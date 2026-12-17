-- Spec 001 amendment (2026-12-16): gifts go straight to the wisher, credits are sold through Paddle.
-- Pre-launch only: it drops the Stripe grant table. The Stripe version is the git tag stripe-connect-baseline.

do $$
begin
  if exists (select 1 from public.grants where status = 'paid') then
    raise exception 'paid Stripe grants exist, migrate them by hand before running 0002';
  end if;
end $$;

-- Stripe pieces that no longer apply

drop function if exists public.complete_grant(text, text);
drop function if exists public.reserve_grant(uuid, uuid, integer, integer, integer, boolean, text, text, integer);
drop function if exists public.mark_grant_awaiting(text);
drop function if exists public.fail_checkout(text);
drop function if exists public.complete_credit_purchase(text);
drop function if exists public.admin_stats();
drop function if exists public.post_wish(uuid, text, text, public.wish_category, integer, char, text, text);
drop view if exists public.wish_supporters;
drop table if exists public.grants;

alter table public.profiles drop column if exists stripe_account_id;
alter table public.profiles drop column if exists payouts_enabled;

alter table public.credit_purchases rename column stripe_checkout_session_id to provider_ref;
alter table public.credit_purchases add column provider text not null default 'paddle';
update public.credit_purchases set provider = 'stripe';

alter table public.stripe_events rename to payment_events;
alter table public.payment_events add column provider text not null default 'paddle';
update public.payment_events set provider = 'stripe';

-- Ways a wisher can be paid. Only the wisher and their own granters ever see the details.

create type public.payout_kind as enum ('paypal', 'wise', 'payoneer', 'bank', 'jazzcash', 'easypaisa', 'upi', 'mobile_money', 'other');

create table public.payout_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.payout_kind not null,
  label text not null check (char_length(label) between 1 and 40),
  details text not null check (char_length(details) between 3 and 500),
  created_at timestamptz not null default now()
);
create index payout_methods_user_idx on public.payout_methods (user_id);

create function public.limit_payout_methods() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Lock the owner so two tabs cannot both add the fifth method.
  perform 1 from public.profiles where id = new.user_id for update;
  if (select count(*) from public.payout_methods where user_id = new.user_id) >= 5 then
    raise exception 'too_many_payout_methods';
  end if;
  return new;
end $$;

create trigger payout_methods_limit
  before insert on public.payout_methods
  for each row execute function public.limit_payout_methods();

-- Gifts. Wishpop never touches the money: the granter pledges, sends it directly, and the wisher confirms.

create type public.gift_status as enum ('pledged', 'sent', 'received', 'not_received', 'expired', 'cancelled');

create table public.grants (
  id uuid primary key default gen_random_uuid(),
  wish_id uuid not null references public.wishes (id) on delete cascade,
  granter_id uuid references public.profiles (id) on delete set null,
  amount_cents integer not null check (amount_cents > 0),
  anonymous boolean not null default false,
  message text check (char_length(message) <= 280),
  status public.gift_status not null default 'pledged',
  reference text check (char_length(reference) <= 120),
  -- A pledge holds its share of the wish for 48 hours. Expiry is applied lazily by the functions below.
  expires_at timestamptz not null default now() + interval '48 hours',
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  received_at timestamptz,
  resolved_at timestamptz
);
create index grants_wish_idx on public.grants (wish_id, status);
create index grants_granter_idx on public.grants (granter_id, created_at desc);

alter table public.payout_methods enable row level security;
alter table public.grants enable row level security;
revoke all on public.payout_methods, public.grants from anon, authenticated;

grant select on public.payout_methods to authenticated;
create policy payout_methods_read_own on public.payout_methods for select using (user_id = auth.uid());

-- Public list of who supported a wish, with anonymous givers masked. Only confirmed gifts count.
create view public.wish_supporters as
  select
    g.id,
    g.wish_id,
    g.amount_cents,
    g.message,
    g.received_at,
    case when g.anonymous then null else p.display_name end as display_name,
    case when g.anonymous then null else p.avatar_url end as avatar_url
  from public.grants g
  join public.wishes w on w.id = g.wish_id
  left join public.profiles p on p.id = g.granter_id
  where g.status = 'received' and w.status in ('live', 'granted');
grant select on public.wish_supporters to anon, authenticated;

-- Posting needs at least one way to be paid, and still costs one credit.
create function public.post_wish(
  p_user_id uuid,
  p_title text,
  p_story text,
  p_category public.wish_category,
  p_amount_cents integer,
  p_country char(2),
  p_city text,
  p_image_url text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_profile public.profiles;
  v_wish_id uuid;
begin
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found then raise exception 'profile_not_found'; end if;
  if v_profile.is_banned then raise exception 'banned'; end if;
  if not exists (select 1 from public.payout_methods where user_id = p_user_id) then
    raise exception 'no_payout_method';
  end if;
  if v_profile.credits < 1 then raise exception 'no_credits'; end if;

  insert into public.wishes (user_id, title, story, category, amount_cents, country, city, image_url)
  values (p_user_id, p_title, p_story, p_category, p_amount_cents, p_country, nullif(p_city, ''), p_image_url)
  returning id into v_wish_id;

  update public.profiles set credits = credits - 1 where id = p_user_id;
  insert into public.credit_ledger (user_id, delta, reason, ref_id)
  values (p_user_id, -1, 'post_wish', v_wish_id::text);

  return v_wish_id;
end $$;

-- Mark a Paddle purchase paid and add its credits. Returns false when already done.
create function public.complete_credit_purchase(p_ref text) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_purchase public.credit_purchases;
begin
  update public.credit_purchases
    set status = 'paid', paid_at = now()
    where provider_ref = p_ref and status <> 'paid'
    returning * into v_purchase;
  if not found then return false; end if;

  update public.profiles set credits = credits + v_purchase.credits where id = v_purchase.user_id;
  insert into public.credit_ledger (user_id, delta, reason, ref_id)
  values (v_purchase.user_id, v_purchase.credits, 'purchase', p_ref);
  insert into public.notifications (user_id, title, body, link)
  values (v_purchase.user_id, 'Credits added', v_purchase.credits || ' wish credits are ready to use.', '/wishes/new');
  return true;
end $$;

create function public.fail_credit_purchase(p_ref text) returns void
language sql security definer set search_path = public as $$
  update public.credit_purchases set status = 'failed' where provider_ref = p_ref and status = 'pending';
$$;

-- Releases pledges nobody acted on in time, so their share of the wish opens up again.
create function public.expire_pledges(p_wish_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.grants set status = 'expired', resolved_at = now()
  where status = 'pledged' and expires_at <= now() and (p_wish_id is null or wish_id = p_wish_id);
$$;

create function public.expire_pledges_for_granter(p_granter_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.grants set status = 'expired', resolved_at = now()
  where status = 'pledged' and expires_at <= now() and granter_id = p_granter_id;
$$;

-- A granter promises an amount. Locks the wish so two granters cannot both take the last dollars.
-- Errors carry the amount still open in DETAIL so the server can explain it.
create function public.pledge_gift(
  p_wish_id uuid,
  p_granter_id uuid,
  p_amount_cents integer,
  p_anonymous boolean,
  p_message text,
  p_min_cents integer
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_wish public.wishes;
  v_granter public.profiles;
  v_held integer;
  v_remaining integer;
  v_left integer;
  v_grant_id uuid;
begin
  select * into v_wish from public.wishes where id = p_wish_id for update;
  if not found or v_wish.status <> 'live' then raise exception 'wish_not_live'; end if;

  select * into v_granter from public.profiles where id = p_granter_id;
  if not found then raise exception 'profile_not_found'; end if;
  if v_granter.is_banned then raise exception 'banned'; end if;
  if v_wish.user_id = p_granter_id then raise exception 'own_wish'; end if;
  if not exists (select 1 from public.payout_methods where user_id = v_wish.user_id) then
    raise exception 'no_payout_method';
  end if;

  perform public.expire_pledges(p_wish_id);
  perform public.expire_pledges_for_granter(p_granter_id);

  if exists (
    select 1 from public.grants where wish_id = p_wish_id and granter_id = p_granter_id and status = 'pledged'
  ) then
    raise exception 'already_pledged';
  end if;
  if (select count(*) from public.grants where granter_id = p_granter_id and status = 'pledged') >= 5 then
    raise exception 'too_many_open';
  end if;
  if (
    select count(*) from public.grants where granter_id = p_granter_id and created_at > now() - interval '1 hour'
  ) >= 10 then
    raise exception 'rate_limited';
  end if;

  select coalesce(sum(amount_cents), 0) into v_held
  from public.grants
  where wish_id = p_wish_id and status in ('pledged', 'sent');

  v_remaining := v_wish.amount_cents - v_wish.raised_cents - v_held;
  if v_wish.amount_cents - v_wish.raised_cents <= 0 then raise exception 'fully_granted'; end if;
  if v_remaining <= 0 then raise exception 'fully_reserved'; end if;
  if p_amount_cents > v_remaining then
    raise exception 'amount_too_high' using detail = v_remaining::text;
  end if;
  if p_amount_cents < least(p_min_cents, v_remaining) then
    raise exception 'amount_too_low' using detail = v_remaining::text;
  end if;
  v_left := v_remaining - p_amount_cents;
  if v_left > 0 and v_left < p_min_cents then
    raise exception 'bad_remainder' using detail = v_remaining::text;
  end if;

  insert into public.grants (wish_id, granter_id, amount_cents, anonymous, message)
  values (p_wish_id, p_granter_id, p_amount_cents, p_anonymous, nullif(p_message, ''))
  returning id into v_grant_id;

  insert into public.notifications (user_id, title, body, link)
  values (
    v_wish.user_id,
    'Someone is granting your wish!',
    case when p_anonymous then 'A kind stranger' else v_granter.display_name end
      || ' promised ' || to_char(p_amount_cents / 100.0, 'FM999999990.00') || ' USD for "' || v_wish.title
      || '". They will send it to you directly. Confirm it on your dashboard when it arrives.',
    '/dashboard#gifts'
  );
  return v_grant_id;
end $$;

-- The wisher's payout methods, only for a granter with an open gift on that wish.
create function public.gift_payout_methods(p_grant_id uuid, p_granter_id uuid)
returns table (id uuid, kind public.payout_kind, label text, details text)
language sql stable security definer set search_path = public as $$
  select m.id, m.kind, m.label, m.details
  from public.grants g
  join public.wishes w on w.id = g.wish_id
  join public.payout_methods m on m.user_id = w.user_id
  where g.id = p_grant_id
    and g.granter_id = p_granter_id
    and g.status in ('pledged', 'sent', 'not_received', 'expired')
  order by m.created_at;
$$;

-- The granter says the money is on its way. Allowed after expiry too, since the money may already have left.
create function public.mark_gift_sent(p_grant_id uuid, p_granter_id uuid, p_reference text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_grant public.grants;
  v_wish public.wishes;
  v_name text;
begin
  update public.grants
    set status = 'sent', sent_at = now(), reference = nullif(p_reference, ''), resolved_at = null
    where id = p_grant_id and granter_id = p_granter_id and status in ('pledged', 'expired')
    returning * into v_grant;
  if not found then raise exception 'gift_not_open'; end if;

  select * into v_wish from public.wishes where id = v_grant.wish_id;
  select case when v_grant.anonymous then 'A kind stranger' else display_name end into v_name
  from public.profiles where id = p_granter_id;

  insert into public.notifications (user_id, title, body, link)
  values (
    v_wish.user_id,
    'A gift is on its way',
    coalesce(v_name, 'A kind stranger') || ' says they sent ' || to_char(v_grant.amount_cents / 100.0, 'FM999999990.00')
      || ' USD for "' || v_wish.title || '". Confirm it when it arrives.',
    '/dashboard#gifts'
  );
end $$;

create function public.cancel_gift(p_grant_id uuid, p_granter_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.grants set status = 'cancelled', resolved_at = now()
  where id = p_grant_id and granter_id = p_granter_id and status in ('pledged', 'expired');
  if not found then raise exception 'gift_not_open'; end if;
end $$;

-- Counts a gift toward the wish. Shared by the wisher's confirmation and admin resolution.
create function public.apply_gift_received(p_grant_id uuid) returns public.wish_status
language plpgsql security definer set search_path = public as $$
declare
  v_grant public.grants;
  v_wish public.wishes;
  v_was_live boolean;
begin
  update public.grants
    set status = 'received', received_at = now(), resolved_at = now()
    where id = p_grant_id and status in ('pledged', 'sent', 'not_received', 'expired')
    returning * into v_grant;
  if not found then raise exception 'gift_not_open'; end if;

  select status = 'live' into v_was_live from public.wishes where id = v_grant.wish_id for update;

  update public.wishes
    set raised_cents = raised_cents + v_grant.amount_cents,
        supporter_count = supporter_count + 1,
        status = case
          when status = 'live' and raised_cents + v_grant.amount_cents >= amount_cents then 'granted'::public.wish_status
          else status end,
        granted_at = case
          when granted_at is null and raised_cents + v_grant.amount_cents >= amount_cents then now()
          else granted_at end
    where id = v_grant.wish_id
    returning * into v_wish;

  if v_grant.granter_id is not null then
    insert into public.notifications (user_id, title, body, link)
    values (
      v_grant.granter_id,
      'Your gift arrived! 🎉',
      'The wisher confirmed your ' || to_char(v_grant.amount_cents / 100.0, 'FM999999990.00') || ' USD for "' || v_wish.title || '". Thank you!',
      '/wish/' || v_wish.id
    );
  end if;

  if v_was_live and v_wish.status = 'granted' then
    insert into public.notifications (user_id, title, body, link)
    values (v_wish.user_id, 'Your wish was granted!', '"' || v_wish.title || '" is fully granted. Leave a thank-you note to earn a bonus credit.', '/wish/' || v_wish.id || '#thank-you');
  end if;

  -- Money already moved outside Wishpop, so it is recorded, but admins hear about wishes past their goal.
  if v_wish.raised_cents > v_wish.amount_cents then
    insert into public.notifications (user_id, title, body, link)
    select p.id,
           'Wish over-funded',
           '"' || v_wish.title || '" has ' || to_char(v_wish.raised_cents / 100.0, 'FM999999990.00')
             || ' USD confirmed against a goal of ' || to_char(v_wish.amount_cents / 100.0, 'FM999999990.00') || ' USD.',
           '/wish/' || v_wish.id
    from public.profiles p
    where p.is_admin;
  end if;
  return v_wish.status;
end $$;

-- The wisher answers: it arrived, or it did not. "Not received" goes to the admins.
create function public.confirm_gift(p_grant_id uuid, p_wisher_id uuid, p_received boolean) returns public.wish_status
language plpgsql security definer set search_path = public as $$
declare
  v_grant public.grants;
  v_wish public.wishes;
begin
  select g.* into v_grant from public.grants g
  join public.wishes w on w.id = g.wish_id
  where g.id = p_grant_id and w.user_id = p_wisher_id
  for update of g;
  if not found then raise exception 'gift_not_found'; end if;

  if p_received then
    return public.apply_gift_received(p_grant_id);
  end if;

  update public.grants set status = 'not_received', resolved_at = now()
  where id = p_grant_id and status = 'sent'
  returning * into v_grant;
  if not found then raise exception 'gift_not_open'; end if;

  select * into v_wish from public.wishes where id = v_grant.wish_id;
  if v_grant.granter_id is not null then
    insert into public.notifications (user_id, title, body, link)
    values (
      v_grant.granter_id,
      'Your gift has not arrived yet',
      'The wisher of "' || v_wish.title || '" has not received your '
        || to_char(v_grant.amount_cents / 100.0, 'FM999999990.00')
        || ' USD yet. Check the payment details you used. Our team has been told.',
      '/dashboard#my-gifts'
    );
  end if;
  insert into public.notifications (user_id, title, body, link)
  select p.id, 'Gift marked not received',
         'A ' || to_char(v_grant.amount_cents / 100.0, 'FM999999990.00') || ' USD gift to "' || v_wish.title || '" needs a look.',
         '/admin/gifts'
  from public.profiles p where p.is_admin;
  return v_wish.status;
end $$;

-- Admin decision on a disputed gift: count it, or close it.
create function public.admin_resolve_gift(p_grant_id uuid, p_outcome text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_outcome = 'received' then
    perform public.apply_gift_received(p_grant_id);
  elsif p_outcome = 'cancelled' then
    update public.grants set status = 'cancelled', resolved_at = now()
    where id = p_grant_id and status in ('pledged', 'sent', 'not_received', 'expired');
    if not found then raise exception 'gift_not_open'; end if;
  else
    raise exception 'bad_outcome';
  end if;
end $$;

create function public.admin_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'banned', (select count(*) from public.profiles where is_banned),
    'payout_ready', (select count(distinct user_id) from public.payout_methods),
    'live', (select count(*) from public.wishes where status = 'live'),
    'granted', (select count(*) from public.wishes where status = 'granted'),
    'hidden', (select count(*) from public.wishes where status = 'hidden'),
    'removed', (select count(*) from public.wishes where status = 'removed'),
    'open_reports', (select count(*) from public.reports where not resolved),
    'credits_sold', (select coalesce(sum(credits), 0) from public.credit_purchases where status = 'paid'),
    'credit_revenue_cents', (select coalesce(sum(amount_cents), 0) from public.credit_purchases where status = 'paid'),
    'gifts_received', (select count(*) from public.grants where status = 'received'),
    'gift_volume_cents', (select coalesce(sum(amount_cents), 0) from public.grants where status = 'received'),
    'gifts_pending', (select count(*) from public.grants where status = 'sent' or (status = 'pledged' and expires_at > now())),
    'gifts_disputed', (select count(*) from public.grants where status = 'not_received')
  )
$$;

-- These take a user id, so only the server (secret key) may call them.
revoke execute on function
  public.post_wish(uuid, text, text, public.wish_category, integer, char, text, text),
  public.complete_credit_purchase(text),
  public.fail_credit_purchase(text),
  public.expire_pledges(uuid),
  public.expire_pledges_for_granter(uuid),
  public.pledge_gift(uuid, uuid, integer, boolean, text, integer),
  public.gift_payout_methods(uuid, uuid),
  public.mark_gift_sent(uuid, uuid, text),
  public.cancel_gift(uuid, uuid),
  public.apply_gift_received(uuid),
  public.confirm_gift(uuid, uuid, boolean),
  public.admin_resolve_gift(uuid, text),
  public.admin_stats(),
  public.limit_payout_methods()
  from public, anon, authenticated;

grant execute on function
  public.post_wish(uuid, text, text, public.wish_category, integer, char, text, text),
  public.complete_credit_purchase(text),
  public.fail_credit_purchase(text),
  public.expire_pledges(uuid),
  public.expire_pledges_for_granter(uuid),
  public.pledge_gift(uuid, uuid, integer, boolean, text, integer),
  public.gift_payout_methods(uuid, uuid),
  public.mark_gift_sent(uuid, uuid, text),
  public.cancel_gift(uuid, uuid),
  public.apply_gift_received(uuid),
  public.confirm_gift(uuid, uuid, boolean),
  public.admin_resolve_gift(uuid, text),
  public.admin_stats()
  to service_role;
