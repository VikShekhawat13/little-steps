-- Little Steps 0.15.0: Family circle. Run once in the Supabase SQL editor, after 20261216000001_suggestions.sql.
--
-- Relatives (Nani, Dadi, an aunt…) can follow a family, read-only, while the family has the Family plan.
-- * Viewers never get the family key. Parents' phones keep a second, smaller copy of only what they
--   chose to share, in circle_records, encrypted with a separate circle key. Viewers can read nothing else.
-- * The only thing a viewer can write is their own love and blessings, and only while the parents allow it.
-- * At most two parents and six viewers in a family. Viewers join only while the family has the Family plan.
-- * When the plan ends, viewers keep what their phone already has, but get nothing new. Nothing is deleted.
-- * Who a viewer is (Nani, a name) is encrypted on the phones. The server only knows that someone follows a family.
-- * Joining when apart: the parent shares a link. The viewer asks to join with their phone's public key,
--   and a parent approves by sealing the circle key for that key. The server never sees the circle key.

-- ---------------------------------------------------------------------------
-- Who is who
-- ---------------------------------------------------------------------------

alter table public.household_members drop constraint if exists household_members_role_check;
alter table public.household_members add constraint household_members_role_check
  check (role in ('owner', 'parent', 'viewer'));
-- A viewer's phone key (public, X25519, base64). Parents seal the circle key for it.
alter table public.household_members add column if not exists public_key text
  check (public_key is null or char_length(public_key) between 40 and 64);
alter table public.household_members drop constraint if exists viewer_has_key;
alter table public.household_members add constraint viewer_has_key check (role <> 'viewer' or public_key is not null);

alter table public.households add column if not exists circle_key_version integer not null default 1;
alter table public.households add column if not exists circle_blessings boolean not null default true;

-- From here on "member" means a parent. Everything that existed before (records, partner invites,
-- deleting the family, the plan) stays for parents only. Viewers use the circle functions below.
create or replace function public.is_household_member(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = hid and m.user_id = (select auth.uid()) and m.role in ('owner', 'parent')
  );
$$;

create or replace function public.is_circle_viewer(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = hid and m.user_id = (select auth.uid()) and m.role = 'viewer'
  );
$$;
revoke all on function public.is_circle_viewer(uuid) from public, anon, authenticated;

-- A viewer's gift or trial must not give a family the plan, so only parents count here.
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
  where mine.user_id = auth.uid() and mine.role in ('owner', 'parent') and other.role in ('owner', 'parent');
$$;
revoke all on function public.my_family_users() from public, anon, authenticated;

-- The plan for a list of people: the same rules as my_plan().
create or replace function public.plan_for(p_users uuid[])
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
  select min(t.started_at) + interval '30 days' into trial_end
  from public.plan_trials t where t.user_id = any (p_users);
  trial_free := trial_end is null;

  -- The last day counts in full, in Indian time. A gift without an end wins over one with an end.
  select (g.until + 1)::timestamp at time zone 'Asia/Kolkata' as ends into gift
  from reports.gifts g
  join auth.users u on lower(u.email) = g.email and u.email_confirmed_at is not null
  where u.id = any (p_users)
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
revoke all on function public.plan_for(uuid[]) from public, anon, authenticated;

create or replace function public.my_plan()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  return public.plan_for(array(select public.my_family_users()));
end;
$$;

-- start_trial() is unchanged: someone signed in before their family is backed up can still start it.
-- A viewer's own trial only ever counts for a family where they are a parent (my_family_users above).

-- Whether a family has the Family plan now: its parents, and the parents of their other families, as in my_plan().
create or replace function public.family_has_plan(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.plan_for(array(
    select distinct other.user_id
    from public.household_members mine
    join public.household_members other on other.household_id = mine.household_id
    where mine.household_id = hid and mine.role in ('owner', 'parent') and other.role in ('owner', 'parent')
  )) ->> 'plan' = 'family';
$$;
revoke all on function public.family_has_plan(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Changes for parents
-- ---------------------------------------------------------------------------

create or replace function public.create_household(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if exists (select 1 from public.households where id = p_id) then
    if public.is_household_member(p_id) then return p_id; end if;
    raise exception 'This family is already registered by someone else';
  end if;
  if (select count(*) from public.household_members where user_id = uid and role in ('owner', 'parent')) >= 3 then
    raise exception 'Too many families on this account';
  end if;
  insert into public.households (id, created_by) values (p_id, uid);
  insert into public.household_members (household_id, user_id, role) values (p_id, uid, 'owner');
  return p_id;
end;
$$;

-- Two parents at most; viewers don't take a parent's place.
create or replace function public.join_household(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  inv public.household_invites;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into inv from public.household_invites
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and used_at is null and expires_at > now()
  for update;
  if inv.token_hash is null then raise exception 'This invite is invalid or has expired'; end if;
  perform 1 from public.households where id = inv.household_id for update;
  if exists (select 1 from public.household_members where household_id = inv.household_id and user_id = uid and role = 'viewer') then
    raise exception 'You follow this family in its family circle. Leave the circle first.';
  end if;
  if not exists (select 1 from public.household_members where household_id = inv.household_id and user_id = uid)
     and (select count(*) from public.household_members
          where household_id = inv.household_id and role in ('owner', 'parent')) >= 2 then
    raise exception 'This family already has two parents.';
  end if;
  insert into public.household_members (household_id, user_id, role)
  values (inv.household_id, uid, 'parent')
  on conflict do nothing;
  update public.household_invites set used_by = uid, used_at = now() where token_hash = inv.token_hash;
  return inv.household_id;
end;
$$;

-- A family goes when its last parent goes, even if relatives still follow it.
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
  where exists (select 1 from public.household_members m
                where m.household_id = h.id and m.user_id = uid and m.role in ('owner', 'parent'))
    and (select count(*) from public.household_members m
         where m.household_id = h.id and m.role in ('owner', 'parent')) = 1;
  delete from reports.gifts g using auth.users u where u.id = uid and g.email = lower(u.email);
  delete from auth.users where id = uid;
end;
$$;

create or replace function reports.delete_account(p_email text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  uid uuid;
begin
  delete from reports.gifts where email = lower(trim(p_email));
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then return 'There is no account with this address'; end if;
  delete from public.households h
  where exists (select 1 from public.household_members m
                where m.household_id = h.id and m.user_id = uid and m.role in ('owner', 'parent'))
    and (select count(*) from public.household_members m
         where m.household_id = h.id and m.role in ('owner', 'parent')) = 1;
  delete from auth.users where id = uid;
  return 'Deleted';
end;
$$;
revoke all on function reports.delete_account(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Circle tables
-- ---------------------------------------------------------------------------

-- One-time circle invites. 'qr': shown in person, carries the circle key, joins at once.
-- 'link': shared by message, carries no key, and only lets someone ask to join.
create table if not exists public.circle_invites (
  token_hash text primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('qr', 'link')),
  expires_at timestamptz not null,
  used_at timestamptz
);
create index if not exists circle_invites_household on public.circle_invites (household_id);

-- Someone who opened a link and asked to join. `details` is encrypted with a key made from the
-- link, so only the parents' phones can read who it is.
create table if not exists public.circle_requests (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  public_key text not null check (char_length(public_key) between 40 and 64),
  details text not null check (char_length(details) <= 2048),
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  unique (household_id, user_id)
);

-- The circle key, sealed for one viewer's phone. One row for each viewer, for the current key.
create table if not exists public.circle_keys (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  key_version integer not null,
  sealed_key text not null check (char_length(sealed_key) <= 512),
  primary key (household_id, user_id)
);

-- The shared copy, encrypted with the circle key. Same shape as records, plus who wrote it.
create table if not exists public.circle_records (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  table_name text not null check (table_name ~ '^[a-z_]{1,40}$'),
  hlc text not null check (char_length(hlc) <= 80),
  device_id text not null check (char_length(device_id) <= 64),
  deleted boolean not null default false,
  key_version integer not null default 1,
  payload text not null check (char_length(payload) <= 16384),
  author uuid references auth.users (id) on delete set null,
  server_seq bigint not null default nextval('public.records_seq'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists circle_records_pull on public.circle_records (household_id, server_seq);
create index if not exists circle_records_author on public.circle_records (author, created_at);

alter table public.circle_invites enable row level security;
alter table public.circle_requests enable row level security;
alter table public.circle_keys enable row level security;
alter table public.circle_records enable row level security;
revoke all on public.circle_invites, public.circle_requests, public.circle_keys, public.circle_records from anon, authenticated;
-- No policies: only the functions below read and write them.

-- ---------------------------------------------------------------------------
-- Circle functions for parents
-- ---------------------------------------------------------------------------

-- Creates a one-time circle invite. A QR is valid for 24 hours, a link for 48.
create or replace function public.create_circle_invite(p_household uuid, p_token text, p_kind text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  expires timestamptz := now() + case when p_kind = 'link' then interval '48 hours' else interval '24 hours' end;
begin
  if not public.is_household_member(p_household) then raise exception 'Not a member of this family'; end if;
  if p_kind not in ('qr', 'link') then raise exception 'Unknown kind of invite'; end if;
  if char_length(p_token) < 32 then raise exception 'Invite token too short'; end if;
  if not public.family_has_plan(p_household) then raise exception 'Family circle needs the Family plan'; end if;
  delete from public.circle_invites where household_id = p_household and (expires_at < now() or used_at is not null);
  if (select count(*) from public.circle_invites where household_id = p_household) >= 10 then
    raise exception 'Too many open invites. Wait for some to be used or to expire.';
  end if;
  insert into public.circle_invites (token_hash, household_id, created_by, kind, expires_at)
  values (encode(extensions.digest(p_token, 'sha256'), 'hex'), p_household, auth.uid(), p_kind, expires);
  return expires;
end;
$$;

-- Everyone in the family: parents and viewers, with viewers' public keys. For parents only.
create or replace function public.circle_members(p_household uuid)
returns table (user_id uuid, role text, public_key text, joined_at timestamptz, key_version integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_household_member(p_household) then raise exception 'Not a member of this family'; end if;
  return query
    select m.user_id, m.role, m.public_key, m.joined_at, k.key_version
    from public.household_members m
    left join public.circle_keys k on k.household_id = m.household_id and k.user_id = m.user_id
    where m.household_id = p_household
    order by m.joined_at;
end;
$$;

create or replace function public.circle_requests_for(p_household uuid)
returns table (id uuid, public_key text, details text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_household_member(p_household) then raise exception 'Not a member of this family'; end if;
  return query
    select r.id, r.public_key, r.details, r.created_at
    from public.circle_requests r
    where r.household_id = p_household and r.status = 'waiting' and r.created_at > now() - interval '7 days'
    order by r.created_at;
end;
$$;

-- Lets the person in. The phone seals the current circle key for the request's public key first.
create or replace function public.approve_circle_request(p_request uuid, p_sealed_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  req public.circle_requests;
  version integer;
begin
  select * into req from public.circle_requests where id = p_request and status = 'waiting' for update;
  if req.id is null then raise exception 'This request is no longer waiting'; end if;
  if not public.is_household_member(req.household_id) then raise exception 'Not a member of this family'; end if;
  select circle_key_version into version from public.households where id = req.household_id for update;
  if not public.family_has_plan(req.household_id) then raise exception 'Family circle needs the Family plan'; end if;
  if exists (select 1 from public.household_members where household_id = req.household_id and user_id = req.user_id) then
    raise exception 'This person is already in your family';
  end if;
  if (select count(*) from public.household_members where household_id = req.household_id and role = 'viewer') >= 6 then
    raise exception 'Your family circle already has six people.';
  end if;
  insert into public.household_members (household_id, user_id, role, public_key)
  values (req.household_id, req.user_id, 'viewer', req.public_key);
  insert into public.circle_keys (household_id, user_id, key_version, sealed_key)
  values (req.household_id, req.user_id, version, p_sealed_key);
  update public.circle_requests set status = 'approved' where id = req.id;
end;
$$;

-- Answered requests are kept for a week so the person's phone can say what happened, then they go.
create or replace function public.decline_circle_request(p_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  hid uuid;
begin
  select household_id into hid from public.circle_requests where id = p_request;
  if hid is null or not public.is_household_member(hid) then raise exception 'This request is no longer waiting'; end if;
  update public.circle_requests set status = 'declined' where id = p_request;
end;
$$;

-- Takes a viewer out. Their phone stops getting anything at once.
-- The parent's phone then calls rotate_circle_key, so the old key opens nothing new.
create or replace function public.remove_circle_member(p_household uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_household_member(p_household) then raise exception 'Not a member of this family'; end if;
  delete from public.household_members where household_id = p_household and user_id = p_user and role = 'viewer';
  if not found then raise exception 'This person is not in your family circle'; end if;
  delete from public.circle_keys where household_id = p_household and user_id = p_user;
end;
$$;

-- A new circle key: sealed for every viewer who is still in. p_keys is [{"user_id": ..., "sealed_key": ...}].
-- The phone then uploads the shared copy again with the new key_version.
create or replace function public.rotate_circle_key(p_household uuid, p_version integer, p_keys jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_version integer;
begin
  if not public.is_household_member(p_household) then raise exception 'Not a member of this family'; end if;
  select circle_key_version into current_version from public.households where id = p_household for update;
  if p_version <> current_version + 1 then raise exception 'The circle key changed on another phone. Try again.'; end if;
  if exists (
    select 1 from public.household_members m
    where m.household_id = p_household and m.role = 'viewer'
      and not exists (select 1 from jsonb_to_recordset(p_keys) as k(user_id uuid, sealed_key text) where k.user_id = m.user_id)
  ) then
    raise exception 'The new key is missing for someone in the circle';
  end if;
  delete from public.circle_keys where household_id = p_household;
  insert into public.circle_keys (household_id, user_id, key_version, sealed_key)
  select p_household, k.user_id, p_version, k.sealed_key
  from jsonb_to_recordset(p_keys) as k(user_id uuid, sealed_key text)
  join public.household_members m on m.household_id = p_household and m.user_id = k.user_id and m.role = 'viewer';
  update public.households set circle_key_version = p_version where id = p_household;
end;
$$;

create or replace function public.set_circle_blessings(p_household uuid, p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_household_member(p_household) then raise exception 'Not a member of this family'; end if;
  update public.households set circle_blessings = p_on where id = p_household;
end;
$$;

-- ---------------------------------------------------------------------------
-- Circle functions for viewers
-- ---------------------------------------------------------------------------

-- Scanned a QR in person: in at once. The QR carries the circle key, so no sealed key is needed now.
create or replace function public.join_circle(p_token text, p_public_key text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  inv public.circle_invites;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into inv from public.circle_invites
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and kind = 'qr' and used_at is null and expires_at > now()
  for update;
  if inv.token_hash is null then raise exception 'This invite is invalid or has expired'; end if;
  perform 1 from public.households where id = inv.household_id for update;
  if not public.family_has_plan(inv.household_id) then raise exception 'Family circle needs the Family plan'; end if;
  if exists (select 1 from public.household_members where household_id = inv.household_id and user_id = uid) then
    raise exception 'You are already in this family';
  end if;
  if (select count(*) from public.household_members where household_id = inv.household_id and role = 'viewer') >= 6 then
    raise exception 'This family circle already has six people.';
  end if;
  if (select count(*) from public.household_members where user_id = uid and role = 'viewer') >= 10 then
    raise exception 'You follow too many families';
  end if;
  insert into public.household_members (household_id, user_id, role, public_key)
  values (inv.household_id, uid, 'viewer', p_public_key);
  update public.circle_invites set used_at = now() where token_hash = inv.token_hash;
  return inv.household_id;
end;
$$;

-- Opened a link: asks to join. A parent has to approve. Returns the request id.
create or replace function public.request_circle(p_token text, p_public_key text, p_details text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  inv public.circle_invites;
  rid uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into inv from public.circle_invites
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and kind = 'link' and used_at is null and expires_at > now()
  for update;
  if inv.token_hash is null then raise exception 'This invite is invalid or has expired'; end if;
  if not public.family_has_plan(inv.household_id) then raise exception 'Family circle needs the Family plan'; end if;
  if exists (select 1 from public.household_members where household_id = inv.household_id and user_id = uid) then
    raise exception 'You are already in this family';
  end if;
  if (select count(*) from public.household_members where user_id = uid and role = 'viewer') >= 10 then
    raise exception 'You follow too many families';
  end if;
  delete from public.circle_requests where household_id = inv.household_id and user_id = uid;
  insert into public.circle_requests (household_id, user_id, public_key, details)
  values (inv.household_id, uid, p_public_key, p_details)
  returning id into rid;
  update public.circle_invites set used_at = now() where token_hash = inv.token_hash;
  return rid;
end;
$$;

-- What became of the caller's request: 'waiting', 'approved', 'declined' or 'gone' (expired or unknown).
create or replace function public.my_circle_request(p_request uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  req public.circle_requests;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into req from public.circle_requests where id = p_request and user_id = auth.uid();
  if req.id is not null and req.created_at > now() - interval '7 days' then return req.status; end if;
  return 'gone';
end;
$$;

-- The families the caller follows. `active` is false while the family has no Family plan:
-- then nothing new comes, and the phone keeps showing what it has.
create or replace function public.my_circles()
returns table (household_id uuid, joined_at timestamptz, key_version integer, sealed_key text, active boolean, blessings boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  return query
    select m.household_id, m.joined_at, h.circle_key_version, k.sealed_key,
           public.family_has_plan(m.household_id), h.circle_blessings
    from public.household_members m
    join public.households h on h.id = m.household_id
    left join public.circle_keys k on k.household_id = m.household_id and k.user_id = m.user_id
    where m.user_id = auth.uid() and m.role = 'viewer'
    order by m.joined_at;
end;
$$;

create or replace function public.leave_circle(p_household uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from public.household_members where household_id = p_household and user_id = auth.uid() and role = 'viewer';
  delete from public.circle_keys where household_id = p_household and user_id = auth.uid();
end;
$$;

-- ---------------------------------------------------------------------------
-- The shared copy: reading and writing
-- ---------------------------------------------------------------------------

-- Parents always get everything new. Viewers get it only while the family has the Family plan.
create or replace function public.pull_circle(p_household uuid, p_after bigint, p_limit integer default 500)
returns table (id uuid, table_name text, hlc text, device_id text, deleted boolean, key_version integer,
               payload text, author uuid, server_seq bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_household_member(p_household) then
    if not public.is_circle_viewer(p_household) then raise exception 'Not a member of this family'; end if;
    if not public.family_has_plan(p_household) then return; end if;
  end if;
  return query
    select r.id, r.table_name, r.hlc, r.device_id, r.deleted, r.key_version, r.payload, r.author, r.server_seq
    from public.circle_records r
    where r.household_id = p_household and r.server_seq > p_after
    order by r.server_seq
    limit least(greatest(p_limit, 1), 500);
end;
$$;

-- Parents write anything in the shared copy, and can delete a blessing to hide it.
-- Viewers write only their own blessings: small, at most 30 a day, and only while blessings are on.
create or replace function public.push_circle_records(p_records jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  r record;
  applied integer := 0;
  c integer;
  parent boolean;
  old_author uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if jsonb_array_length(p_records) > 500 then raise exception 'Too many records in one upload'; end if;
  for r in
    select * from jsonb_to_recordset(p_records) as x(
      id uuid, household_id uuid, table_name text, hlc text, device_id text,
      deleted boolean, key_version integer, payload text)
  loop
    parent := public.is_household_member(r.household_id);
    select t.author into old_author from public.circle_records t where t.id = r.id;
    if found and not exists (select 1 from public.circle_records t where t.id = r.id and t.household_id = r.household_id) then
      raise exception 'Not a member of this family';
    end if;
    if not parent then
      if not public.is_circle_viewer(r.household_id) then raise exception 'Not a member of this family'; end if;
      if r.table_name <> 'blessing' then raise exception 'Family circle is read-only'; end if;
      if old_author is not null and old_author <> uid then raise exception 'Family circle is read-only'; end if;
      if char_length(r.payload) > 2048 then raise exception 'This message is too long'; end if;
      if not (select h.circle_blessings from public.households h where h.id = r.household_id) then
        raise exception 'Blessings are turned off in this family';
      end if;
      if not public.family_has_plan(r.household_id) then raise exception 'Family circle is paused'; end if;
      if (select count(*) from public.circle_records t where t.author = uid and t.created_at > now() - interval '1 day') >= 30 then
        raise exception 'That''s a lot of love for one day. Try again tomorrow.';
      end if;
    end if;
    insert into public.circle_records as t (id, household_id, table_name, hlc, device_id, deleted, key_version, payload, author)
    values (r.id, r.household_id, r.table_name, r.hlc, r.device_id,
            coalesce(r.deleted, false), coalesce(r.key_version, 1), r.payload, uid)
    on conflict (id) do update set
      table_name = excluded.table_name,
      hlc = excluded.hlc,
      device_id = excluded.device_id,
      deleted = excluded.deleted,
      key_version = excluded.key_version,
      payload = excluded.payload,
      server_seq = nextval('public.records_seq'),
      updated_at = now()
    where t.household_id = excluded.household_id and excluded.hlc > t.hlc;
    get diagnostics c = row_count;
    applied := applied + c;
  end loop;
  return applied;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tidying and the owner's numbers
-- ---------------------------------------------------------------------------

-- Run now and then (or from a schedule): used and expired invites, and old requests. Returns how many went.
create or replace function reports.forget_old_circle_invites()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  a integer;
  b integer;
begin
  delete from public.circle_invites where expires_at < now() - interval '1 day' or used_at < now() - interval '1 day';
  get diagnostics a = row_count;
  delete from public.circle_requests where created_at < now() - interval '7 days';
  get diagnostics b = row_count;
  return a + b;
end;
$$;
revoke all on function reports.forget_old_circle_invites() from public, anon, authenticated;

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
  (select count(*) from (select household_id from public.household_members where role in ('owner', 'parent')
     group by household_id having count(*) > 1) p) as families_with_two_parents,
  (select count(distinct household_id) from public.household_members where role = 'viewer') as families_with_circle,
  (select count(*) from public.household_members where role = 'viewer') as circle_viewers;
revoke all on reports.overview from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------

revoke all on function
  public.create_circle_invite(uuid, text, text),
  public.circle_members(uuid),
  public.circle_requests_for(uuid),
  public.approve_circle_request(uuid, text),
  public.decline_circle_request(uuid),
  public.remove_circle_member(uuid, uuid),
  public.rotate_circle_key(uuid, integer, jsonb),
  public.set_circle_blessings(uuid, boolean),
  public.join_circle(text, text),
  public.request_circle(text, text, text),
  public.my_circle_request(uuid),
  public.my_circles(),
  public.leave_circle(uuid),
  public.pull_circle(uuid, bigint, integer),
  public.push_circle_records(jsonb)
from public, anon;

grant execute on function
  public.create_circle_invite(uuid, text, text),
  public.circle_members(uuid),
  public.circle_requests_for(uuid),
  public.approve_circle_request(uuid, text),
  public.decline_circle_request(uuid),
  public.remove_circle_member(uuid, uuid),
  public.rotate_circle_key(uuid, integer, jsonb),
  public.set_circle_blessings(uuid, boolean),
  public.join_circle(text, text),
  public.request_circle(text, text, text),
  public.my_circle_request(uuid),
  public.my_circles(),
  public.leave_circle(uuid),
  public.pull_circle(uuid, bigint, integer),
  public.push_circle_records(jsonb)
to authenticated;
