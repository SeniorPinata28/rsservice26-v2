create table public.telegram_delivery_queue (
  lead_id uuid not null references public.leads(id) on delete cascade,
  event_key text not null,
  message text,
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  sent_at timestamptz,
  primary key (lead_id, event_key)
);

alter table public.telegram_delivery_queue enable row level security;
revoke all on public.telegram_delivery_queue from public, anon, authenticated;
grant select, insert, update on public.telegram_delivery_queue to service_role;
create index telegram_delivery_due on public.telegram_delivery_queue (next_attempt_at)
  where sent_at is null;

create function public.enqueue_telegram_delivery() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.raw_payload->>'telegram_delivery' = 'queue' then
      insert into public.telegram_delivery_queue (lead_id, event_key) values (new.id, 'lead');
    end if;
  elsif new.source = 'telegram' and (new.raw_payload->'telegram_followups')
      is distinct from (old.raw_payload->'telegram_followups') then
    insert into public.telegram_delivery_queue (lead_id, event_key, message)
    select new.id, 'followup:' || (item->>'update_id'), item->>'text'
    from jsonb_array_elements(coalesce(new.raw_payload->'telegram_followups', '[]'::jsonb)) as entries(item)
    where item ? 'update_id' and item->>'text' is not null
      and not exists (
        select 1 from jsonb_array_elements(coalesce(old.raw_payload->'telegram_followups', '[]'::jsonb)) as old_entries(previous)
        where previous->>'update_id' = item->>'update_id'
      )
    on conflict (lead_id, event_key) do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.enqueue_telegram_delivery() from public, anon, authenticated;

create trigger enqueue_telegram_delivery
after insert or update of raw_payload on public.leads
for each row execute function public.enqueue_telegram_delivery();

create function public.claim_telegram_delivery(
  target_lead uuid default null, target_event text default null, retry_now boolean default false
) returns setof public.telegram_delivery_queue
language sql set search_path = '' as $$
  with ready as (
    select q.lead_id, q.event_key
    from public.telegram_delivery_queue q
    where q.sent_at is null
      and (q.locked_at is null or q.locked_at < now() - interval '2 minutes')
      and (q.next_attempt_at <= now() or (retry_now and target_lead is not null))
      and (target_lead is null or q.lead_id = target_lead)
      and (target_event is null or q.event_key = target_event)
    order by q.next_attempt_at
    limit 10
    for update skip locked
  )
  update public.telegram_delivery_queue q
  set locked_at = now(), attempts = q.attempts + 1
  from ready
  where q.lead_id = ready.lead_id and q.event_key = ready.event_key
  returning q.*;
$$;
revoke execute on function public.claim_telegram_delivery(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.claim_telegram_delivery(uuid, text, boolean) to service_role;

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('rs-telegram-delivery', '* * * * *', $job$
  select net.http_post(
    url := 'https://www.rsservice26.ru/api/internal/telegram-delivery',
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret.decrypted_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  )
  from vault.decrypted_secrets secret
  where secret.name = 'rs_telegram_delivery_cron'
    and exists (
      select 1 from public.telegram_delivery_queue q
      where q.sent_at is null and q.next_attempt_at <= now()
        and (q.locked_at is null or q.locked_at < now() - interval '2 minutes')
    );
$job$);
