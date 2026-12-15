-- Spec 001: Wishpop MVP schema

create extension if not exists pgcrypto;

create type public.wish_category as enum ('education', 'health', 'food', 'home', 'family', 'dream', 'other');
create type public.wish_status as enum ('live', 'granted', 'hidden', 'removed');
create type public.payment_status as enum ('pending', 'paid', 'failed');
create type public.ledger_reason as enum ('signup_bonus', 'purchase', 'post_wish', 'thank_you_bonus', 'admin_adjust');

-- Tables

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Friend' check (char_length(display_name) between 1 and 60),
  avatar_url text,
  bio text check (char_length(bio) <= 280),
  country char(2),
  credits integer not null default 0 check (credits >= 0),
  stripe_account_id text unique,
  payouts_enabled boolean not null default false,
  is_admin boolean not null default false,
  is_banned boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.wishes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 5 and 90),
  story text not null check (char_length(story) between 30 and 3000),
  category public.wish_category not null,
  amount_cents integer not null check (amount_cents between 500 and 1000000),
  raised_cents integer not null default 0 check (raised_cents >= 0),
  supporter_count integer not null default 0,
  currency text not null default 'usd',
  country char(2) not null,
  city text check (char_length(city) <= 80),
  image_url text,
  status public.wish_status not null default 'live',
  report_count integer not null default 0,
  thank_you_note text check (char_length(thank_you_note) <= 1000),
  thank_you_at timestamptz,
  granted_at timestamptz,
  created_at timestamptz not null default now()
);
create index wishes_status_created_idx on public.wishes (status, created_at desc);
create index wishes_user_idx on public.wishes (user_id);

create table public.grants (
  id uuid primary key default gen_random_uuid(),
  wish_id uuid not null references public.wishes (id) on delete cascade,
  granter_id uuid references public.profiles (id) on delete set null,
  amount_cents integer not null check (amount_cents > 0),
  fee_cents integer not null check (fee_cents >= 0),
  processing_cents integer not null check (processing_cents >= 0),
  currency text not null default 'usd',
  anonymous boolean not null default false,
  message text check (char_length(message) <= 280),
  status public.payment_status not null default 'pending',
  -- True once Checkout finished with a delayed method (bank debit) that has not cleared yet.
  awaiting_payment boolean not null default false,
  client_ip_hash text,
  stripe_checkout_session_id text not null unique,
  stripe_payment_intent_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index grants_wish_idx on public.grants (wish_id, status);
create index grants_pending_ip_idx on public.grants (client_ip_hash, created_at) where status = 'pending';
create index grants_granter_idx on public.grants (granter_id);

create table public.credit_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pack_id text not null,
  credits integer not null check (credits > 0),
  amount_cents integer not null check (amount_cents > 0),
  status public.payment_status not null default 'pending',
  stripe_checkout_session_id text not null unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table public.credit_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  delta integer not null,
  reason public.ledger_reason not null,
  ref_id text,
  created_at timestamptz not null default now()
);
create index credit_ledger_user_idx on public.credit_ledger (user_id, created_at desc);
-- One ledger row per (reason, ref): a replayed webhook cannot credit twice.
create unique index credit_ledger_ref_uniq on public.credit_ledger (reason, ref_id) where ref_id is not null;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  wish_id uuid not null references public.wishes (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 2 and 40),
  details text check (char_length(details) <= 500),
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (wish_id, reporter_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.stripe_events (
  id text primary key,
  type text not null,
  created_at timestamptz not null default now()
);

-- Row level security. The server uses the secret key for writes, so browsers
-- only get the reads they need.

alter table public.profiles enable row level security;
alter table public.wishes enable row level security;
alter table public.grants enable row level security;
alter table public.credit_purchases enable row level security;
alter table public.credit_ledger enable row level security;
alter table public.reports enable row level security;
alter table public.notifications enable row level security;
alter table public.stripe_events enable row level security;

revoke all on public.profiles, public.wishes, public.grants, public.credit_purchases,
  public.credit_ledger, public.reports, public.notifications, public.stripe_events
  from anon, authenticated;

-- Credits, Stripe ids and ban flags stay private.
grant select (id, display_name, avatar_url, bio, country, payouts_enabled, created_at)
  on public.profiles to anon, authenticated;
create policy profiles_read on public.profiles for select using (true);

grant select on public.wishes to anon, authenticated;
create policy wishes_read on public.wishes for select
  using (status in ('live', 'granted') or user_id = auth.uid());

grant select on public.notifications to authenticated;
create policy notifications_read_own on public.notifications for select using (user_id = auth.uid());

grant select on public.credit_ledger to authenticated;
create policy ledger_read_own on public.credit_ledger for select using (user_id = auth.uid());

-- Public list of who supported a wish, with anonymous givers masked.
create view public.wish_supporters as
  select
    g.id,
    g.wish_id,
    g.amount_cents,
    g.message,
    g.paid_at,
    case when g.anonymous then null else p.display_name end as display_name,
    case when g.anonymous then null else p.avatar_url end as avatar_url
  from public.grants g
  join public.wishes w on w.id = g.wish_id
  left join public.profiles p on p.id = g.granter_id
  where g.status = 'paid' and w.status in ('live', 'granted');
grant select on public.wish_supporters to anon, authenticated;

-- New users: a profile and one free credit.

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url, country, credits)
  values (
    new.id,
    left(coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      split_part(new.email, '@', 1),
      'Friend'
    ), 60),
    -- Signup metadata is client-controlled, so only trust avatars that came from Google.
    case when new.raw_app_meta_data ->> 'provider' = 'google' then new.raw_user_meta_data ->> 'avatar_url' end,
    upper(nullif(new.raw_user_meta_data ->> 'country', '')),
    1
  );
  insert into public.credit_ledger (user_id, delta, reason, ref_id)
  values (new.id, 1, 'signup_bonus', new.id::text);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Spend one credit and publish, in one transaction.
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
  if v_profile.credits < 1 then raise exception 'no_credits'; end if;

  insert into public.wishes (user_id, title, story, category, amount_cents, country, city, image_url)
  values (p_user_id, p_title, p_story, p_category, p_amount_cents, p_country, nullif(p_city, ''), p_image_url)
  returning id into v_wish_id;

  update public.profiles set credits = credits - 1 where id = p_user_id;
  insert into public.credit_ledger (user_id, delta, reason, ref_id)
  values (p_user_id, -1, 'post_wish', v_wish_id::text);

  return v_wish_id;
end $$;

-- Mark a credit purchase paid and add its credits. Returns false when already done.
create function public.complete_credit_purchase(p_session_id text) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_purchase public.credit_purchases;
begin
  update public.credit_purchases
    set status = 'paid', paid_at = now()
    where stripe_checkout_session_id = p_session_id and status <> 'paid'
    returning * into v_purchase;
  if not found then return false; end if;

  update public.profiles set credits = credits + v_purchase.credits where id = v_purchase.user_id;
  insert into public.credit_ledger (user_id, delta, reason, ref_id)
  values (v_purchase.user_id, v_purchase.credits, 'purchase', p_session_id);
  insert into public.notifications (user_id, title, body, link)
  values (v_purchase.user_id, 'Credits added', v_purchase.credits || ' wish credits are ready to use.', '/wishes/new');
  return true;
end $$;

-- Mark a grant paid and move the wish forward. Returns false when already done.
create function public.complete_grant(p_session_id text, p_payment_intent_id text) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_grant public.grants;
  v_wish public.wishes;
begin
  update public.grants
    set status = 'paid', paid_at = now(), stripe_payment_intent_id = p_payment_intent_id
    where stripe_checkout_session_id = p_session_id and status <> 'paid'
    returning * into v_grant;
  if not found then return false; end if;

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

  insert into public.notifications (user_id, title, body, link)
  values (
    v_wish.user_id,
    case when v_wish.status = 'granted' then 'Your wish was granted!' else 'Someone supported your wish' end,
    '"' || v_wish.title || '" received ' || to_char(v_grant.amount_cents / 100.0, 'FM999999990.00') || ' USD.',
    '/wish/' || v_wish.id
  );

  if v_grant.granter_id is not null then
    insert into public.notifications (user_id, title, body, link)
    values (v_grant.granter_id, 'Thank you for granting!', 'Your gift to "' || v_wish.title || '" went through.', '/wish/' || v_wish.id);
  end if;

  -- Captured money is always recorded, but admins hear about it when a wish ends up over its goal.
  if v_wish.raised_cents > v_wish.amount_cents then
    insert into public.notifications (user_id, title, body, link)
    select p.id,
           'Wish over-funded',
           '"' || v_wish.title || '" raised ' || to_char(v_wish.raised_cents / 100.0, 'FM999999990.00')
             || ' USD against a goal of ' || to_char(v_wish.amount_cents / 100.0, 'FM999999990.00') || ' USD.',
           '/wish/' || v_wish.id
    from public.profiles p
    where p.is_admin;
  end if;
  return true;
end $$;

-- Holds part of a wish for one checkout. Locks the wish so two granters cannot both take the last dollars.
-- Errors carry the amount still open in DETAIL so the server can explain it.
create function public.reserve_grant(
  p_wish_id uuid,
  p_granter_id uuid,
  p_amount_cents integer,
  p_fee_cents integer,
  p_processing_cents integer,
  p_anonymous boolean,
  p_message text,
  p_client_ip_hash text,
  p_min_cents integer
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_wish public.wishes;
  v_held integer;
  v_remaining integer;
  v_left integer;
  v_grant_id uuid;
begin
  select * into v_wish from public.wishes where id = p_wish_id for update;
  if not found or v_wish.status <> 'live' then raise exception 'wish_not_live'; end if;

  if p_client_ip_hash is not null and (
    select count(*) from public.grants
    where client_ip_hash = p_client_ip_hash and status = 'pending' and created_at > now() - interval '10 minutes'
  ) >= 5 then
    raise exception 'rate_limited';
  end if;
  if (
    select count(*) from public.grants
    where wish_id = p_wish_id and status = 'pending' and created_at > now() - interval '10 minutes'
  ) >= 30 then
    raise exception 'rate_limited';
  end if;

  -- Open checkouts last 30 minutes; delayed bank payments stay held until they clear or fail.
  select coalesce(sum(amount_cents), 0) into v_held
  from public.grants
  where wish_id = p_wish_id and status = 'pending'
    and (awaiting_payment or created_at > now() - interval '35 minutes');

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

  insert into public.grants (
    wish_id, granter_id, amount_cents, fee_cents, processing_cents, anonymous, message, client_ip_hash, stripe_checkout_session_id
  ) values (
    p_wish_id, p_granter_id, p_amount_cents, p_fee_cents, p_processing_cents, p_anonymous, nullif(p_message, ''),
    p_client_ip_hash, 'reserved_' || gen_random_uuid()
  )
  returning id into v_grant_id;
  return v_grant_id;
end $$;

-- Checkout finished with a bank debit that has not cleared: keep holding the amount.
create function public.mark_grant_awaiting(p_session_id text) returns void
language sql security definer set search_path = public as $$
  update public.grants set awaiting_payment = true
  where stripe_checkout_session_id = p_session_id and status = 'pending';
$$;

create function public.fail_checkout(p_session_id text) returns void
language sql security definer set search_path = public as $$
  update public.grants set status = 'failed' where stripe_checkout_session_id = p_session_id and status = 'pending';
  update public.credit_purchases set status = 'failed' where stripe_checkout_session_id = p_session_id and status = 'pending';
$$;

-- One report per user per wish. Three reports hide the wish for admin review.
create function public.report_wish(p_user_id uuid, p_wish_id uuid, p_reason text, p_details text)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_count integer;
begin
  insert into public.reports (wish_id, reporter_id, reason, details)
  values (p_wish_id, p_user_id, p_reason, nullif(p_details, ''))
  on conflict (wish_id, reporter_id) do nothing;

  if not found then
    select report_count into v_count from public.wishes where id = p_wish_id;
    return v_count;
  end if;

  update public.wishes
    set report_count = report_count + 1,
        status = case when report_count + 1 >= 3 and status = 'live' then 'hidden'::public.wish_status else status end
    where id = p_wish_id
    returning report_count into v_count;
  return v_count;
end $$;

-- Thank-you note on a granted wish gives one credit back, once.
create function public.submit_thank_you(p_user_id uuid, p_wish_id uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.wishes
    set thank_you_note = p_note, thank_you_at = now()
    where id = p_wish_id and user_id = p_user_id and status = 'granted' and thank_you_note is null;
  if not found then raise exception 'thank_you_not_allowed'; end if;

  update public.profiles set credits = credits + 1 where id = p_user_id;
  insert into public.credit_ledger (user_id, delta, reason, ref_id)
  values (p_user_id, 1, 'thank_you_bonus', p_wish_id::text);
end $$;

-- Admin credit corrections, always with a ledger row. The credits check constraint blocks negatives.
create function public.admin_adjust_credits(p_user_id uuid, p_delta integer, p_ref text) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_credits integer;
begin
  if p_delta = 0 then raise exception 'delta_must_not_be_zero'; end if;
  update public.profiles set credits = credits + p_delta where id = p_user_id returning credits into v_credits;
  if not found then raise exception 'profile_not_found'; end if;
  insert into public.credit_ledger (user_id, delta, reason, ref_id)
  values (p_user_id, p_delta, 'admin_adjust', p_ref);
  return v_credits;
end $$;

-- Totals for the admin overview, computed in the database so they stay right at any size.
create function public.admin_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'banned', (select count(*) from public.profiles where is_banned),
    'payout_ready', (select count(*) from public.profiles where payouts_enabled),
    'live', (select count(*) from public.wishes where status = 'live'),
    'granted', (select count(*) from public.wishes where status = 'granted'),
    'hidden', (select count(*) from public.wishes where status = 'hidden'),
    'removed', (select count(*) from public.wishes where status = 'removed'),
    'open_reports', (select count(*) from public.reports where not resolved),
    'credits_sold', (select coalesce(sum(credits), 0) from public.credit_purchases where status = 'paid'),
    'credit_revenue_cents', (select coalesce(sum(amount_cents), 0) from public.credit_purchases where status = 'paid'),
    'paid_grants', (select count(*) from public.grants where status = 'paid'),
    'grant_volume_cents', (select coalesce(sum(amount_cents), 0) from public.grants where status = 'paid'),
    'fee_cents', (select coalesce(sum(fee_cents), 0) from public.grants where status = 'paid'),
    'processing_cents', (select coalesce(sum(processing_cents), 0) from public.grants where status = 'paid')
  )
$$;

-- These functions take a user id, so only the server (secret key) may call them.
revoke execute on function
  public.post_wish(uuid, text, text, public.wish_category, integer, char, text, text),
  public.complete_credit_purchase(text),
  public.complete_grant(text, text),
  public.fail_checkout(text),
  public.reserve_grant(uuid, uuid, integer, integer, integer, boolean, text, text, integer),
  public.mark_grant_awaiting(text),
  public.report_wish(uuid, uuid, text, text),
  public.submit_thank_you(uuid, uuid, text),
  public.admin_adjust_credits(uuid, integer, text),
  public.admin_stats(),
  public.handle_new_user()
  from public, anon, authenticated;

grant execute on function
  public.post_wish(uuid, text, text, public.wish_category, integer, char, text, text),
  public.complete_credit_purchase(text),
  public.complete_grant(text, text),
  public.fail_checkout(text),
  public.reserve_grant(uuid, uuid, integer, integer, integer, boolean, text, text, integer),
  public.mark_grant_awaiting(text),
  public.report_wish(uuid, uuid, text, text),
  public.submit_thank_you(uuid, uuid, text),
  public.admin_adjust_credits(uuid, integer, text),
  public.admin_stats()
  to service_role;

-- Wish photos: public to read, each user uploads into a folder named after their id.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wish-images', 'wish-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy wish_images_upload_own on storage.objects for insert to authenticated
  with check (bucket_id = 'wish-images' and (storage.foldername(name))[1] = auth.uid()::text);
