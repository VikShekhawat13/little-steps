-- Little Steps: server schema (run once in the Supabase SQL editor, or with `supabase db push`).
--
-- Design (see docs/ARCHITECTURE.md §7 and docs/PRIVACY.md):
-- * The server never sees family data in readable form. Every synced row (household, pregnancy,
--   kick sessions, movements, …) is end-to-end encrypted on the phone and stored here as one
--   opaque `payload` in `records`. Only sync metadata (ids, clock, deleted flag) is readable.
-- * Supabase Auth (email one-time code) decides WHO may read and write a household's records.
--   Row Level Security enforces that only members of a household can see its rows.
-- * Writes go through functions so "latest edit wins" is enforced on the server too.
-- * No anonymous access. The publishable key alone can do nothing without a signed-in member.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.households (
  id uuid primary key,                       -- same id as the household on the phone
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'parent' check (role in ('owner', 'parent')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index household_members_user on public.household_members (user_id);

-- One-time partner invites. Only a hash of the invite token is stored.
create table public.household_invites (
  token_hash text primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  used_by uuid references auth.users (id) on delete set null,
  used_at timestamptz
);

create sequence public.records_seq;

-- Encrypted copies of the phone's synced rows.
create table public.records (
  id uuid primary key,                        -- row id on the phone (UUIDv7)
  household_id uuid not null references public.households (id) on delete cascade,
  table_name text not null check (table_name ~ '^[a-z_]{1,40}$'),
  hlc text not null check (char_length(hlc) <= 80),       -- hybrid logical clock: decides which edit wins
  device_id text not null check (char_length(device_id) <= 64),
  deleted boolean not null default false,
  key_version integer not null default 1,
  payload text not null check (char_length(payload) <= 16384), -- base64 ciphertext (XChaCha20-Poly1305)
  server_seq bigint not null default nextval('public.records_seq'), -- pull cursor
  updated_at timestamptz not null default now()
);
create index records_pull on public.records (household_id, server_seq);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;
alter table public.records enable row level security;

revoke all on public.households, public.household_members, public.household_invites, public.records from anon;
revoke insert, update, delete on public.households, public.household_members, public.household_invites, public.records from authenticated;
revoke all on public.household_invites from authenticated;

create or replace function public.is_household_member(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = hid and m.user_id = (select auth.uid())
  );
$$;

create policy "members read their household" on public.households
  for select to authenticated using (public.is_household_member(id));

create policy "members see who is in their household" on public.household_members
  for select to authenticated using (public.is_household_member(household_id));

create policy "members read their records" on public.records
  for select to authenticated using (public.is_household_member(household_id));

-- No insert/update/delete policies: all writes go through the functions below.

-- ---------------------------------------------------------------------------
-- Functions (the only way to write)
-- ---------------------------------------------------------------------------

-- Registers the phone's household on the server and makes the caller its owner.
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
  if (select count(*) from public.household_members where user_id = uid) >= 3 then
    raise exception 'Too many families on this account';
  end if;
  insert into public.households (id, created_by) values (p_id, uid);
  insert into public.household_members (household_id, user_id, role) values (p_id, uid, 'owner');
  return p_id;
end;
$$;

-- Creates a one-time invite (valid 24 hours). The phone keeps the token; only its hash is stored.
create or replace function public.create_invite(p_household uuid, p_token text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  expires timestamptz := now() + interval '24 hours';
begin
  if not public.is_household_member(p_household) then raise exception 'Not a member of this family'; end if;
  if char_length(p_token) < 32 then raise exception 'Invite token too short'; end if;
  delete from public.household_invites where household_id = p_household and (expires_at < now() or used_at is not null);
  insert into public.household_invites (token_hash, household_id, created_by, expires_at)
  values (encode(extensions.digest(p_token, 'sha256'), 'hex'), p_household, auth.uid(), expires);
  return expires;
end;
$$;

-- Joins the family behind an invite token. Returns the household id.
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
  insert into public.household_members (household_id, user_id, role)
  values (inv.household_id, uid, 'parent')
  on conflict do nothing;
  update public.household_invites set used_by = uid, used_at = now() where token_hash = inv.token_hash;
  return inv.household_id;
end;
$$;

-- Uploads encrypted rows. A row only replaces the stored one when its clock value is newer.
create or replace function public.push_records(p_records jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  applied integer := 0;
  c integer;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if jsonb_array_length(p_records) > 500 then raise exception 'Too many records in one upload'; end if;
  for r in
    select * from jsonb_to_recordset(p_records) as x(
      id uuid, household_id uuid, table_name text, hlc text, device_id text,
      deleted boolean, key_version integer, payload text)
  loop
    if not public.is_household_member(r.household_id) then
      raise exception 'Not a member of this family';
    end if;
    insert into public.records as t (id, household_id, table_name, hlc, device_id, deleted, key_version, payload)
    values (r.id, r.household_id, r.table_name, r.hlc, r.device_id,
            coalesce(r.deleted, false), coalesce(r.key_version, 1), r.payload)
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

-- Erases a family's cloud copy for everyone in it (GDPR Art. 17, DPDPA s.12).
create or replace function public.delete_household(p_household uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_household_member(p_household) then raise exception 'Not a member of this family'; end if;
  delete from public.households where id = p_household; -- members, invites and records cascade
end;
$$;

-- Deletes the caller's sign-in account (their email address) and any family left without members.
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
  delete from auth.users where id = uid;
end;
$$;

revoke all on function
  public.is_household_member(uuid),
  public.create_household(uuid),
  public.create_invite(uuid, text),
  public.join_household(text),
  public.push_records(jsonb),
  public.delete_household(uuid),
  public.delete_my_account()
from public, anon;

grant execute on function
  public.is_household_member(uuid),
  public.create_household(uuid),
  public.create_invite(uuid, text),
  public.join_household(text),
  public.push_records(jsonb),
  public.delete_household(uuid),
  public.delete_my_account()
to authenticated;
