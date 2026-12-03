-- Each confirmation screen is a single CRM submission, even across separate taps.
create unique index if not exists leads_telegram_draft_unique
on public.leads ((raw_payload->>'telegram_draft_id'))
where source = 'telegram' and raw_payload->>'telegram_draft_id' is not null;

alter table public.leads
add column if not exists telegram_manager_notified_at timestamptz;
