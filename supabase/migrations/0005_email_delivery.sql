-- Spec 002: gift emails. Notifications become an outbox the server drains through Resend.

alter table public.profiles add column email_gift_notifications boolean not null default true;

alter table public.notifications
  add column email_state text not null default 'pending'
    check (email_state in ('pending', 'sending', 'sent', 'skipped', 'failed')),
  add column email_attempts integer not null default 0,
  add column emailed_at timestamptz;

-- Everything sent before this migration stays in-app only. Without this line the first delivery emails the whole history.
update public.notifications set email_state = 'skipped';

create index notifications_email_queue_idx on public.notifications (created_at)
  where email_state in ('pending', 'failed');

-- Claims up to p_limit emails for one delivery run. Rows another run holds are skipped, so each email goes out once.
create function public.claim_notification_emails(p_titles text[], p_limit integer)
returns table (id uuid, user_id uuid, email text, display_name text, title text, body text, link text)
language sql security definer set search_path = public as $$
  update public.notifications n set email_state = 'skipped'
  where n.email_state = 'pending' and not (n.title = any(coalesce(p_titles, '{}')));

  update public.notifications n set email_state = 'skipped'
  from public.profiles p
  where p.id = n.user_id
    and n.email_state in ('pending', 'failed')
    and (not p.email_gift_notifications or p.is_banned);

  update public.notifications n set email_state = 'skipped'
  where n.email_state in ('pending', 'failed')
    and not exists (select 1 from auth.users u where u.id = n.user_id and coalesce(u.email, '') <> '');

  with picked as (
    select q.id
    from public.notifications q
    where q.email_state = 'pending' or (q.email_state = 'failed' and q.email_attempts < 3)
    order by q.created_at
    limit greatest(coalesce(p_limit, 0), 0)
    for update skip locked
  )
  update public.notifications n
    set email_state = 'sending', email_attempts = n.email_attempts + 1
  from picked, public.profiles p, auth.users u
  where n.id = picked.id and p.id = n.user_id and u.id = n.user_id
  returning n.id, n.user_id, u.email::text, p.display_name, n.title, n.body, n.link;
$$;

create function public.finish_notification_email(p_id uuid, p_ok boolean) returns void
language sql security definer set search_path = public as $$
  update public.notifications
    set email_state = case when p_ok then 'sent' else 'failed' end,
        emailed_at = case when p_ok then now() else emailed_at end
  where id = p_id and email_state = 'sending';
$$;

revoke execute on function
  public.claim_notification_emails(text[], integer),
  public.finish_notification_email(uuid, boolean)
  from public, anon, authenticated;

grant execute on function
  public.claim_notification_emails(text[], integer),
  public.finish_notification_email(uuid, boolean)
  to service_role;
