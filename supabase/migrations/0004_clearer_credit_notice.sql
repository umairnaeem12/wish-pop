-- Spec 001 amendment (2026-12-17): the purchase notification named the pack size, which read like the balance.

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
  values (
    v_purchase.user_id,
    'Credit pack bought',
    'Your ' || v_purchase.credits || '-credit pack is in. Each wish you post uses 1 credit. See every change on your Credits page.',
    '/credits#history'
  );
  return true;
end $$;

-- Reword notifications sent before this migration.
update public.notifications
set title = 'Credit pack bought',
    body = 'Your ' || substring(body from '^(\d+) ') || '-credit pack is in. Each wish you post uses 1 credit. See every change on your Credits page.',
    link = '/credits#history'
where title = 'Credits added' and body ~ '^\d+ wish credits are ready to use\.$';
