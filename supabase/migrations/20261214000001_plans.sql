-- Little Steps 0.11.0: plans. Run once in the Supabase SQL editor, after 20261212000001_accounts.sql.
--
-- * A plan belongs to a family: if one parent has it, everyone in the family has it.
-- * reports.gifts is the owner's list of people who get everything without paying. It sits in the `reports`
--   schema, which the app can't reach. Only someone signed in to this Supabase project can change it.
-- * plan_trials holds the day a trial was started, and nothing about why.
-- * Phones learn only what applies to themselves, through my_plan().

-- ---------------------------------------------------------------------------
-- Free access for chosen people (owner only)
-- ---------------------------------------------------------------------------

create table reports.gifts (
  email text primary key check (email ~ '^[^@[:space:]]+@[^@[:space:]]+$'),
  note text check (char_length(note) <= 80),            -- e.g. "cousin"
  until date,                                           -- the last day; empty means no end
  added_at timestamptz not null default now()
);

-- Accounts store addresses in small letters, so " Cousin@Example.com" typed by hand has to match too.
create or replace function reports.tidy_gift()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.email := lower(trim(new.email));
  return new;
end;
$$;
create trigger tidy_gift before insert or update on reports.gifts
  for each row execute function reports.tidy_gift();

-- select reports.give_access('cousin@example.com', 'cousin');
-- select reports.give_access('friend@example.com', 'friend', '2027-12-31');
create or replace function reports.give_access(p_email text, p_note text default null, p_until date default null)
returns text
language plpgsql
set search_path = ''
as $$
begin
  insert into reports.gifts (email, note, until) values (p_email, p_note, p_until)
  on conflict (email) do update set note = coalesce(excluded.note, reports.gifts.note), until = excluded.until, added_at = now();
  return lower(trim(p_email)) || ' has full access ' || coalesce('until ' || p_until, 'with no end');
end;
$$;

-- select reports.take_back('cousin@example.com');
create or replace function reports.take_back(p_email text)
returns text
language plpgsql
set search_path = ''
as $$
begin
  delete from reports.gifts where email = lower(trim(p_email));
  if not found then return 'This address was not on the list'; end if;
  return 'Taken off the list. The app notices the next time it is opened with internet';
end;
$$;

-- An address nobody signed up with is not kept for longer than about 90 days. Returns how many were removed.
create or replace function reports.forget_unused_gifts()
returns integer
language sql
set search_path = ''
as $$
  with gone as (
    delete from reports.gifts g
    where g.added_at < now() - interval '90 days'
      and not exists (select 1 from auth.users u where lower(u.email) = g.email and u.email_confirmed_at is not null)
    returning 1
  )
  select count(*)::integer from gone;
$$;

-- ---------------------------------------------------------------------------
-- The 30-day trial
-- ---------------------------------------------------------------------------

create table public.plan_trials (
  user_id uuid primary key references auth.users (id) on delete cascade,
  started_at timestamptz not null default now()
);
alter table public.plan_trials enable row level security;
revoke all on public.plan_trials from anon, authenticated;
-- No policies: only the functions below read and write it.

-- The caller and everyone who shares a family with them.
create or replace function public.my_family_users()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() where auth.uid() is not null
  union
  select other.user_id
  from public.household_members mine
  join public.household_members other on other.household_id = mine.household_id
  where mine.user_id = auth.uid();
$$;
-- Not for the API: it is only used inside the functions below.
revoke all on function public.my_family_users() from public, anon, authenticated;

-- {"plan": "family" | "free", "source": "gift" | "trial" | null, "until": time | null, "trial_available": boolean}
create or replace function public.my_plan()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  gift record;
  trial_end timestamptz;
  trial_free boolean;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;

  select min(t.started_at) + interval '30 days' into trial_end
  from public.plan_trials t where t.user_id in (select public.my_family_users());
  trial_free := trial_end is null;

  -- The last day counts in full, in Indian time. A gift without an end wins over one with an end.
  select (g.until + 1)::timestamp at time zone 'Asia/Kolkata' as ends into gift
  from reports.gifts g
  join auth.users u on lower(u.email) = g.email and u.email_confirmed_at is not null
  where u.id in (select public.my_family_users())
    and (g.until is null or (g.until + 1)::timestamp at time zone 'Asia/Kolkata' > now())
  order by g.until desc nulls first
  limit 1;

  if found then
    return jsonb_build_object('plan', 'family', 'source', 'gift', 'until', gift.ends, 'trial_available', trial_free);
  end if;
  if trial_end > now() then
    return jsonb_build_object('plan', 'family', 'source', 'trial', 'until', trial_end, 'trial_available', false);
  end if;
  return jsonb_build_object('plan', 'free', 'source', null, 'until', null, 'trial_available', trial_free);
end;
$$;

-- Once for each family. Calling it again changes nothing.
create or replace function public.start_trial()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from public.plan_trials t where t.user_id in (select public.my_family_users())) then
    insert into public.plan_trials (user_id) values (auth.uid()) on conflict do nothing;
  end if;
  return public.my_plan();
end;
$$;

revoke all on function public.my_plan(), public.start_trial() from public, anon;
grant execute on function public.my_plan(), public.start_trial() to authenticated;

-- ---------------------------------------------------------------------------
-- Deleting an account also takes its address off the owner's list
-- ---------------------------------------------------------------------------

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  delete from public.households h
  where exists (select 1 from public.household_members m where m.household_id = h.id and m.user_id = uid)
    and (select count(*) from public.household_members m where m.household_id = h.id) = 1;
  delete from reports.gifts g using auth.users u where u.id = uid and g.email = lower(u.email);
  delete from auth.users where id = uid;
end;
$$;

-- ---------------------------------------------------------------------------
-- For the owner
-- ---------------------------------------------------------------------------

-- The only report with addresses in it: the ones the owner typed in.
create or replace view reports.gift_list as
select
  g.email,
  g.note,
  coalesce(g.until::text, 'no end') as until,
  case
    when g.until < (now() at time zone 'Asia/Kolkata')::date then 'ended'
    when exists (select 1 from auth.users u where lower(u.email) = g.email and u.email_confirmed_at is not null) then 'in use'
    else 'has not signed up yet'
  end as status,
  g.added_at::date as added
from reports.gifts g
order by g.added_at desc;

create or replace view reports.trials as
select
  count(*) filter (where started_at > now() - interval '30 days') as running,
  count(*) filter (where started_at <= now() - interval '30 days') as ended
from public.plan_trials;

revoke all on all tables in schema reports from public, anon, authenticated;
revoke all on all functions in schema reports from public, anon, authenticated;
