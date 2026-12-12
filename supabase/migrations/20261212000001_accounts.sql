-- Little Steps 0.8.0: accounts. Run once in the Supabase SQL editor, after 20261211000001_init.sql.
--
-- * An account is only an email address in Supabase Auth. It holds nothing about the pregnancy or the baby.
-- * account_activity notes in which weeks an account opened the app, and with which version. Not the day,
--   not what was done. It is the smallest thing that answers "how many families still use it?".
-- * The `reports` schema is for the project owner, in the SQL editor. The app can't reach it, and it shows
--   totals only, never an email address.

create table public.account_activity (
  user_id uuid not null references auth.users (id) on delete cascade,
  week date not null,                                   -- the Monday of that week (UTC)
  app_version text not null check (app_version ~ '^[0-9.]{1,20}$'),
  platform text not null check (platform in ('android', 'ios', 'web')),
  primary key (user_id, week)
);
create index account_activity_week on public.account_activity (week);

alter table public.account_activity enable row level security;
revoke all on public.account_activity from anon, authenticated;
-- No policies: only the function below writes, and only the owner reads.

create or replace function public.mark_active(p_version text, p_platform text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  insert into public.account_activity (user_id, week, app_version, platform)
  values (uid, date_trunc('week', now() at time zone 'utc')::date, p_version, p_platform)
  on conflict (user_id, week) do update set app_version = excluded.app_version, platform = excluded.platform;
  -- Kept for 13 months, as the privacy notice says.
  delete from public.account_activity where user_id = uid and week < (now() - interval '13 months')::date;
end;
$$;

revoke all on function public.mark_active(text, text) from public, anon;
grant execute on function public.mark_active(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Numbers for the owner
-- ---------------------------------------------------------------------------

create schema if not exists reports;
revoke all on schema reports from public, anon, authenticated;

-- An address counts as registered once its owner has opened the link or typed the code.
create or replace view reports.overview as
select
  (select count(*) from auth.users where email_confirmed_at is not null) as registered,
  (select count(*) from auth.users where email_confirmed_at is not null and created_at > now() - interval '7 days') as new_last_7_days,
  (select count(*) from auth.users where email_confirmed_at is null) as started_but_not_finished,
  (select count(distinct user_id) from public.account_activity
     where week = date_trunc('week', now() at time zone 'utc')::date) as active_this_week,
  (select count(distinct user_id) from public.account_activity
     where week >= (date_trunc('week', now() at time zone 'utc') - interval '3 weeks')::date) as active_last_4_weeks,
  (select count(*) from public.households) as families_with_backup,
  (select count(*) from (select household_id from public.household_members group by household_id having count(*) > 1) p) as families_with_two_parents;

create or replace view reports.weekly as
select
  w.week::date as week,
  (select count(*) from auth.users u
     where u.email_confirmed_at is not null
       and date_trunc('week', u.created_at at time zone 'utc')::date = w.week::date) as new_accounts,
  (select count(*) from public.account_activity a where a.week = w.week::date) as active_accounts
from generate_series(
  date_trunc('week', now() at time zone 'utc') - interval '25 weeks',
  date_trunc('week', now() at time zone 'utc'),
  interval '1 week') as w (week)
order by 1 desc;

-- Of the people who signed up in a week: how many used the app 1, 4 and 12 weeks later. Empty: too early to know.
create or replace view reports.retention as
with people as (
  select id, date_trunc('week', created_at at time zone 'utc')::date as joined
  from auth.users where email_confirmed_at is not null
), this as (select date_trunc('week', now() at time zone 'utc')::date as week)
select
  p.joined as signed_up_in_week_of,
  count(*) as people,
  case when p.joined + 7 < (select week from this) then count(*) filter (where exists
    (select 1 from public.account_activity a where a.user_id = p.id and a.week = p.joined + 7)) end as back_after_1_week,
  case when p.joined + 28 < (select week from this) then count(*) filter (where exists
    (select 1 from public.account_activity a where a.user_id = p.id and a.week = p.joined + 28)) end as back_after_4_weeks,
  case when p.joined + 84 < (select week from this) then count(*) filter (where exists
    (select 1 from public.account_activity a where a.user_id = p.id and a.week = p.joined + 84)) end as back_after_12_weeks
from people p
group by p.joined
order by p.joined desc;

create or replace view reports.versions as
select app_version, platform, count(*) as accounts
from public.account_activity
where week = date_trunc('week', now() at time zone 'utc')::date
group by 1, 2
order by 3 desc;

-- Addresses that were typed in but never confirmed are not kept. Returns how many were removed.
create or replace function reports.forget_unfinished_sign_ups()
returns integer
language sql
set search_path = ''
as $$
  with gone as (
    delete from auth.users where email_confirmed_at is null and created_at < now() - interval '30 days' returning 1
  )
  select count(*)::integer from gone;
$$;

revoke all on all tables in schema reports from public, anon, authenticated;
revoke all on function reports.forget_unfinished_sign_ups() from public, anon, authenticated;
