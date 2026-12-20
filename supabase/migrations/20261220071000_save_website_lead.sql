create index leads_website_fingerprint_recent
  on public.leads ((raw_payload->>'website_request_fingerprint'), created_at desc)
  where raw_payload ? 'website_request_fingerprint';

create function public.save_website_lead(
  submission jsonb, fingerprint text, window_seconds integer
) returns setof public.leads
language plpgsql
set search_path = ''
as $$
declare
  existing public.leads;
  incoming public.leads;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(fingerprint, 0));
  select * into existing from public.leads
    where raw_payload ? 'website_request_fingerprint'
      and raw_payload->>'website_request_fingerprint' = fingerprint
      and created_at >= now() - make_interval(secs => greatest(1, least(window_seconds, 3600)))
    order by created_at desc limit 1;
  if found then
    return next existing;
    return;
  end if;

  incoming := jsonb_populate_record(null::public.leads, submission);
  return query insert into public.leads (
    public_id, type, status, source, name, phone, car_text, vin, mileage, request_text, raw_payload
  ) values (
    incoming.public_id, incoming.type, incoming.status, incoming.source, incoming.name,
    incoming.phone, incoming.car_text, incoming.vin, incoming.mileage, incoming.request_text,
    incoming.raw_payload || jsonb_build_object('website_request_fingerprint', fingerprint)
  ) returning *;
end;
$$;

revoke execute on function public.save_website_lead(jsonb, text, integer) from public, anon, authenticated;
grant execute on function public.save_website_lead(jsonb, text, integer) to service_role;

alter table public.telegram_delivery_queue add column telegram_message_id bigint;
