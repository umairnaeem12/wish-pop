-- Spec 001 amendment (2026-12-16), review fixes: payout privacy, pledge abuse, refunds and races.

-- Payout details only while a gift can still be paid: open pledges, sent gifts, unresolved disputes,
-- and lapsed pledges for 7 days (the granter may have paid just before the deadline). Never on hidden wishes.
create or replace function public.gift_payout_methods(p_grant_id uuid, p_granter_id uuid)
returns table (id uuid, kind public.payout_kind, label text, details text)
language sql stable security definer set search_path = public as $$
  select m.id, m.kind, m.label, m.details
  from public.grants g
  join public.wishes w on w.id = g.wish_id
  join public.profiles gp on gp.id = g.granter_id
  join public.payout_methods m on m.user_id = w.user_id
  where g.id = p_grant_id
    and g.granter_id = p_granter_id
    and not gp.is_banned
    and w.status in ('live', 'granted')
    and (
      g.status in ('sent', 'not_received')
      or (g.status in ('pledged', 'expired') and g.expires_at > now() - interval '7 days')
    )
  order by m.created_at;
$$;

-- Same rules as before, plus a lock on the granter so parallel pledges cannot dodge the per-granter limits.
create or replace function public.pledge_gift(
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
  select * into v_granter from public.profiles where id = p_granter_id for update;
  if not found then raise exception 'profile_not_found'; end if;
  if v_granter.is_banned then raise exception 'banned'; end if;

  select * into v_wish from public.wishes where id = p_wish_id for update;
  if not found or v_wish.status <> 'live' then raise exception 'wish_not_live'; end if;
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

-- A wisher can release a promise that was never sent, so nobody can sit on a wish.
create function public.decline_pledge(p_grant_id uuid, p_wisher_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_grant public.grants;
  v_title text;
begin
  update public.grants g set status = 'cancelled', resolved_at = now()
  from public.wishes w
  where g.id = p_grant_id and w.id = g.wish_id and w.user_id = p_wisher_id and g.status in ('pledged', 'expired')
  returning g.* into v_grant;
  if not found then raise exception 'gift_not_open'; end if;

  select title into v_title from public.wishes where id = v_grant.wish_id;
  if v_grant.granter_id is not null then
    insert into public.notifications (user_id, title, body, link)
    values (
      v_grant.granter_id,
      'Your promise was released',
      'The wisher of "' || v_title || '" released your unsent promise. Please do not send money for it.',
      '/dashboard#my-gifts'
    );
  end if;
end $$;

-- Deleting a payout method, locked per user so two tabs cannot remove the last one while gifts are open.
create function public.delete_payout_method(p_method_id uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from public.profiles where id = p_user_id for update;
  if not exists (select 1 from public.payout_methods where id = p_method_id and user_id = p_user_id) then
    raise exception 'method_not_found';
  end if;
  if (select count(*) from public.payout_methods where user_id = p_user_id) = 1 and exists (
    select 1 from public.grants g join public.wishes w on w.id = g.wish_id
    where w.user_id = p_user_id
      and (g.status in ('sent', 'not_received') or (g.status = 'pledged' and g.expires_at > now()))
  ) then
    raise exception 'last_method_open_gifts';
  end if;
  delete from public.payout_methods where id = p_method_id and user_id = p_user_id;
end $$;

-- Granters with money promised or on its way hear when a wish goes under review.
create function public.notify_granters_on_hide() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status in ('live', 'granted') and new.status in ('hidden', 'removed') then
    insert into public.notifications (user_id, title, body, link)
    select distinct g.granter_id,
           'A wish you promised to is under review',
           '"' || new.title || '" was hidden. Please do not send money for it until it is back. You can cancel an unsent promise on your dashboard.',
           '/dashboard#my-gifts'
    from public.grants g
    where g.wish_id = new.id and g.granter_id is not null
      and (g.status = 'sent' or (g.status = 'pledged' and g.expires_at > now()));
  end if;
  return new;
end $$;

create trigger wishes_notify_granters_on_hide
  after update of status on public.wishes
  for each row execute function public.notify_granters_on_hide();

-- Refunds and chargebacks take the credits back (as far as the balance allows) and tell the admins.
create function public.refund_credit_purchase(p_ref text) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_purchase public.credit_purchases;
  v_take integer;
begin
  select * into v_purchase from public.credit_purchases where provider_ref = p_ref and status = 'paid' for update;
  if not found then return false; end if;
  if exists (select 1 from public.credit_ledger where reason = 'admin_adjust' and ref_id = 'refund:' || p_ref) then
    return false;
  end if;

  select least(credits, v_purchase.credits) into v_take from public.profiles where id = v_purchase.user_id for update;
  update public.profiles set credits = credits - v_take where id = v_purchase.user_id;
  insert into public.credit_ledger (user_id, delta, reason, ref_id)
  values (v_purchase.user_id, -v_take, 'admin_adjust', 'refund:' || p_ref);
  update public.credit_purchases set status = 'failed' where id = v_purchase.id;

  insert into public.notifications (user_id, title, body, link)
  select p.id, 'Credit purchase refunded',
         'Paddle refunded ' || p_ref || '. ' || v_take || ' of ' || v_purchase.credits || ' credits were taken back.',
         '/admin?tab=users'
  from public.profiles p where p.is_admin;
  return true;
end $$;

-- Paid but the amounts did not match, so nothing was credited. A person has to look.
create function public.flag_credit_purchase(p_ref text, p_reason text) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, title, body, link)
  select p.id, 'Credit purchase needs a look',
         'Paddle transaction ' || p_ref || ' was not credited: ' || left(p_reason, 200) || '.',
         '/admin?tab=users'
  from public.profiles p where p.is_admin;
$$;

-- Only pending purchases can be credited, so a refunded (failed) purchase never gets its credits back.
create or replace function public.complete_credit_purchase(p_ref text) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_purchase public.credit_purchases;
begin
  update public.credit_purchases
    set status = 'paid', paid_at = now()
    where provider_ref = p_ref and status = 'pending'
    returning * into v_purchase;
  if not found then return false; end if;

  update public.profiles set credits = credits + v_purchase.credits where id = v_purchase.user_id;
  insert into public.credit_ledger (user_id, delta, reason, ref_id)
  values (v_purchase.user_id, v_purchase.credits, 'purchase', p_ref);
  insert into public.notifications (user_id, title, body, link)
  values (v_purchase.user_id, 'Credits added', v_purchase.credits || ' wish credits are ready to use.', '/wishes/new');
  return true;
end $$;

-- Throttles the confirm endpoint, which calls the Paddle API on every request.
alter table public.credit_purchases add column last_checked_at timestamptz;

create function public.touch_credit_check(p_ref text, p_user_id uuid, p_min_seconds integer) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.credit_purchases set last_checked_at = now()
  where provider_ref = p_ref and user_id = p_user_id
    and (last_checked_at is null or last_checked_at < now() - make_interval(secs => p_min_seconds));
  return found;
end $$;

revoke execute on function
  public.decline_pledge(uuid, uuid),
  public.delete_payout_method(uuid, uuid),
  public.notify_granters_on_hide(),
  public.refund_credit_purchase(text),
  public.flag_credit_purchase(text, text),
  public.touch_credit_check(text, uuid, integer)
  from public, anon, authenticated;

grant execute on function
  public.decline_pledge(uuid, uuid),
  public.delete_payout_method(uuid, uuid),
  public.refund_credit_purchase(text),
  public.flag_credit_purchase(text, text),
  public.touch_credit_check(text, uuid, integer)
  to service_role;
