-- Little Steps 0.17.0: alerts from your partner and family circle. Run once in the Supabase SQL editor,
-- after 20261217000003_circle_privacy.sql.
--
-- The server can't read what a family writes: everything is end-to-end encrypted. It only sees which table a new
-- row belongs to (for example 'baby_name'), so an alert says "Your partner added a name idea", never the name.
-- At most one alert of each kind for a family every 10 minutes; for relatives, at most one update a day.
--
-- Nothing here sends anything by itself: the 'family-alerts' function (supabase/functions/family-alerts) sends
-- what is waiting when a phone has uploaded something. No pg_cron, no pg_net, no keys in the database.

-- ---------------------------------------------------------------------------
-- Push addresses: one for each phone that allowed notifications. Deleted with the account.
-- ---------------------------------------------------------------------------

create table if not exists public.push_tokens (
  token text primary key check (token ~ '^ExponentPushToken\[[A-Za-z0-9_-]{10,100}\]$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Groups this person turned off on that phone: 'partner', 'circle'.
  off text[] not null default '{}' check (off <@ array['partner', 'circle']::text[]),
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;
-- No policies: only the functions below read and write it.

create or replace function public.register_push_token(p_token text, p_off text[] default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  insert into public.push_tokens as t (token, user_id, off, updated_at)
  values (p_token, uid, coalesce(p_off, '{}'), now())
  on conflict (token) do update set user_id = excluded.user_id, off = excluded.off, updated_at = now();
  -- A phone that was reset gets a new address: keep the 5 newest for each person.
  delete from public.push_tokens t
  where t.user_id = uid
    and t.token not in (select x.token from public.push_tokens x where x.user_id = uid order by x.updated_at desc limit 5);
end;
$$;

create or replace function public.forget_push_token(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens t where t.token = p_token and t.user_id = (select auth.uid());
$$;

revoke all on function public.register_push_token(text, text[]), public.forget_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text[]), public.forget_push_token(text) to authenticated;

-- ---------------------------------------------------------------------------
-- What is waiting to be sent. Only the kind, never what was written. Kept 2 days at most.
-- ---------------------------------------------------------------------------

create table if not exists public.push_outbox (
  id bigint generated always as identity primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  kind text not null check (kind in ('name', 'letter', 'visit', 'love', 'request', 'update')),
  -- 'parents' or 'viewers' (relatives in the family circle).
  audience text not null check (audience in ('parents', 'viewers')),
  sender uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists push_outbox_waiting on public.push_outbox (household_id, kind, created_at);

alter table public.push_outbox enable row level security;
revoke all on public.push_outbox from anon, authenticated;

-- Queues an alert unless the same kind went to this family a short while ago.
create or replace function public.queue_alert(p_household uuid, p_kind text, p_audience text, p_gap interval)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.push_outbox o
    where o.household_id = p_household and o.kind = p_kind and o.created_at > now() - p_gap
  ) then
    return;
  end if;
  insert into public.push_outbox (household_id, kind, audience, sender) values (p_household, p_kind, p_audience, auth.uid());
end;
$$;
revoke all on function public.queue_alert(uuid, text, text, interval) from public, anon, authenticated;

-- A parent added a name idea, a shared letter or a visit: tell the other parent. Only new rows, not edits.
create or replace function public.alert_on_record()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted then return new; end if;
  perform public.queue_alert(
    new.household_id,
    case new.table_name when 'baby_name' then 'name' when 'letter' then 'letter' else 'visit' end,
    'parents',
    interval '10 minutes'
  );
  return new;
end;
$$;

drop trigger if exists alert_on_record on public.records;
create trigger alert_on_record
after insert on public.records
for each row
when (new.table_name in ('baby_name', 'letter', 'appointment'))
execute function public.alert_on_record();

-- A relative sent love: tell the parents. A parent shared something new: tell the relatives, once a day at most.
create or replace function public.alert_on_circle_record()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  from_parent boolean;
begin
  if new.deleted or new.author is null then return new; end if;
  from_parent := exists (
    select 1 from public.household_members m
    where m.household_id = new.household_id and m.user_id = new.author and m.role in ('owner', 'parent')
  );
  if new.table_name = 'blessing' and not from_parent then
    perform public.queue_alert(new.household_id, 'love', 'parents', interval '10 minutes');
  elsif from_parent and new.table_name not in ('blessing', 'viewer') then
    perform public.queue_alert(new.household_id, 'update', 'viewers', interval '1 day');
  end if;
  return new;
end;
$$;

drop trigger if exists alert_on_circle_record on public.circle_records;
create trigger alert_on_circle_record
after insert on public.circle_records
for each row
execute function public.alert_on_circle_record();

-- Someone opened an invite link and asked to join: tell the parents.
create or replace function public.alert_on_circle_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.queue_alert(new.household_id, 'request', 'parents', interval '10 minutes');
  return new;
end;
$$;

drop trigger if exists alert_on_circle_request on public.circle_requests;
create trigger alert_on_circle_request
after insert on public.circle_requests
for each row
execute function public.alert_on_circle_request();

revoke all on function public.alert_on_record(), public.alert_on_circle_record(), public.alert_on_circle_request() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- For the 'family-alerts' function only (it runs with the service key).
-- ---------------------------------------------------------------------------

-- What to send now for the families this person belongs to, to whom. Marks it sent.
create or replace function public.claim_alerts(p_user uuid)
returns table (token text, kind text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.push_outbox o where o.created_at < now() - interval '2 days';
  return query
  with waiting as (
    update public.push_outbox o set sent_at = now()
    where o.sent_at is null
      and o.household_id in (select m.household_id from public.household_members m where m.user_id = p_user)
    returning o.household_id, o.kind, o.audience, o.sender
  )
  select distinct t.token, w.kind
  from waiting w
  join public.household_members m on m.household_id = w.household_id
    and ((w.audience = 'parents' and m.role in ('owner', 'parent')) or (w.audience = 'viewers' and m.role = 'viewer'))
    and m.user_id is distinct from w.sender
  join public.push_tokens t on t.user_id = m.user_id
  where not ((case when w.kind in ('name', 'letter', 'visit') then 'partner' else 'circle' end) = any (t.off));
end;
$$;

-- Addresses the push service says no longer work.
create or replace function public.forget_push_tokens(p_tokens text[])
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens t where t.token = any (p_tokens);
$$;

revoke all on function public.claim_alerts(uuid), public.forget_push_tokens(text[]) from public, anon, authenticated;
grant execute on function public.claim_alerts(uuid), public.forget_push_tokens(text[]) to service_role;
