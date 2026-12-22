-- Monthly report by email. The app keeps finished report pages next to the
-- budget (<user id>/report-YYYY-MM.html); every 15 minutes a job asks the
-- "report-email" function to send the ones that are due, only ever to the
-- address the person logs in with.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- An unknown time zone would otherwise fail the whole sending run.
create function public.is_timezone(tz text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  perform pg_catalog.timezone(tz, '2026-01-01T00:00:00Z'::timestamptz);
  return true;
exception when others then
  return false;
end;
$$;

create table public.report_emails (
  user_id uuid primary key default auth.uid()
    references auth.users (id) on delete cascade,
  enabled boolean not null default false,
  frequency text not null default 'monthly'
    check (frequency in ('weekly', 'monthly')),
  -- Day of the month, or 1 (Monday) to 7 for weekly.
  send_day smallint not null default 1 check (send_day between 1 and 28),
  send_hour smallint not null default 8 check (send_hour between 0 and 23),
  timezone text not null default 'UTC'
    check (length(timezone) < 64 and public.is_timezone(timezone)),
  last_sent_on date,
  last_manual_at timestamptz,
  last_error text,
  stop_token uuid not null default gen_random_uuid(),
  check (frequency = 'monthly' or send_day <= 7)
);

alter table public.report_emails enable row level security;

create policy "users manage only their own report email"
on public.report_emails for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- The sending record is only for the server to change.
revoke all on public.report_emails from public, anon, authenticated;
grant select (
  user_id, enabled, frequency, send_day, send_hour, timezone, last_sent_on,
  last_error
) on public.report_emails to authenticated;
grant insert (enabled, frequency, send_day, send_hour, timezone),
  update (enabled, frequency, send_day, send_hour, timezone)
  on public.report_emails to authenticated;
grant all on public.report_emails to service_role;

-- Takes up to 50 reports that are due and marks them as sent today, so two
-- runs never send the same one. The function clears the mark if it fails.
create function public.claim_due_reports(moment timestamptz default now())
returns table (user_id uuid, email text, month text, stop_token uuid)
language sql
security definer
set search_path = ''
as $$
  with local_time as (
    select r.user_id as id, moment at time zone r.timezone as now_there
    from public.report_emails r
    where r.enabled
  ),
  due as (
    select r.user_id as id, l.now_there
    from public.report_emails r
    join local_time l on l.id = r.user_id
    join auth.users u on u.id = r.user_id
    where u.email_confirmed_at is not null
      and extract(hour from l.now_there) >= r.send_hour
      and r.last_sent_on is distinct from l.now_there::date
      and r.send_day = case r.frequency
        when 'weekly' then extract(isodow from l.now_there)
        else extract(day from l.now_there)
      end
    limit 50
    for update of r skip locked
  )
  update public.report_emails r
  set last_sent_on = due.now_there::date
  from due, auth.users u
  where r.user_id = due.id and u.id = due.id
  returning
    r.user_id,
    u.email::text,
    -- Monthly: the month that ended. Weekly: the month yesterday was in.
    to_char(
      case r.frequency
        when 'weekly' then due.now_there - interval '1 day'
        else due.now_there - interval '1 month'
      end,
      'YYYY-MM'
    ),
    r.stop_token;
$$;

-- "Email it now": at most once every two minutes.
create function public.claim_manual_report(uid uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with claimed as (
    insert into public.report_emails as r (user_id, last_manual_at)
    values (uid, now())
    on conflict (user_id) do update set last_manual_at = now()
    where r.last_manual_at is null
      or r.last_manual_at < now() - interval '2 minutes'
    returning 1
  )
  select exists (select 1 from claimed);
$$;

-- The job proves itself with a random secret that never leaves the database.
select vault.create_secret(
  gen_random_uuid()::text || gen_random_uuid()::text, 'report_email_secret'
);

create function public.is_report_job(given text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from vault.decrypted_secrets
    where name = 'report_email_secret' and decrypted_secret = given
  );
$$;

revoke execute on function public.claim_due_reports(timestamptz),
  public.claim_manual_report(uuid), public.is_report_job(text)
  from public, anon, authenticated;
grant execute on function public.claim_due_reports(timestamptz),
  public.claim_manual_report(uuid), public.is_report_job(text)
  to service_role;

-- Does nothing until the function's address is stored (see README) and
-- somebody has switched the email on.
select cron.schedule('report-email', '*/15 * * * *', $$
  select net.http_post(
    url := address.decrypted_secret,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-report-secret', secret.decrypted_secret
    ),
    body := '{"action":"due"}'::jsonb,
    timeout_milliseconds := 60000
  )
  from vault.decrypted_secrets address, vault.decrypted_secrets secret
  where address.name = 'report_email_url'
    and secret.name = 'report_email_secret'
    and exists (select 1 from public.report_emails where enabled);
$$);
