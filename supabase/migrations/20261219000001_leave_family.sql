-- Little Steps 0.19.0: leaving a family, removing a partner, and telling the other parent when the family is deleted.
-- Run once in the Supabase SQL editor, after 20261218000002_purchases.sql. Safe to run more than once.
--
-- * Leave: one parent goes, everything else stays. The last parent can't leave, only delete.
-- * Remove partner: either parent can take the other out, for example when an old account still holds the place.
-- * Delete: as before it erases the family's cloud copy and circle for everyone. Only a parent can do it.
--   The other parent's phone now learns what happened, and that parent decides about the copy on their own phone.
-- * family_notices says only that a family ended for someone, and how. It goes after 90 days, or with the account.

create table if not exists public.family_notices (
  user_id uuid not null references auth.users (id) on delete cascade,
  household_id uuid not null,
  reason text not null check (reason in ('deleted', 'removed')),
  created_at timestamptz not null default now(),
  primary key (user_id, household_id)
);
alter table public.family_notices enable row level security;
revoke all on public.family_notices from anon, authenticated;
-- No policies: only the functions below read and write it.

create or replace function public.delete_household(p_household uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_household_member(p_household) then raise exception 'Not a member of this family'; end if;
  delete from public.family_notices where created_at < now() - interval '90 days';
  insert into public.family_notices (user_id, household_id, reason)
  select m.user_id, p_household, 'deleted' from public.household_members m
  where m.household_id = p_household and m.role in ('owner', 'parent') and m.user_id <> auth.uid()
  on conflict (user_id, household_id) do update set reason = excluded.reason, created_at = now();
  delete from public.households where id = p_household; -- members, invites, records and the circle cascade
end;
$$;

create or replace function public.leave_family(p_household uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_household_member(p_household) then raise exception 'Not a member of this family'; end if;
  -- One at a time, so two parents can't both leave and strand the family.
  perform 1 from public.households where id = p_household for update;
  if (select count(*) from public.household_members
      where household_id = p_household and role in ('owner', 'parent')) < 2 then
    raise exception 'You are the only parent in this family. Use Delete everything instead.';
  end if;
  delete from public.household_members where household_id = p_household and user_id = auth.uid();
  delete from public.household_invites where household_id = p_household and used_at is null;
  delete from public.circle_invites where household_id = p_household and created_by = auth.uid() and used_at is null;
  update public.household_members set role = 'owner' where household_id = p_household and role = 'parent';
end;
$$;

create or replace function public.remove_partner(p_household uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- The lock comes first: if both remove each other at once, only the first one goes through.
  perform 1 from public.households where id = p_household for update;
  if not public.is_household_member(p_household) then raise exception 'Not a member of this family'; end if;
  if p_user = auth.uid() then raise exception 'Use Leave this family for yourself'; end if;
  delete from public.household_members
  where household_id = p_household and user_id = p_user and role in ('owner', 'parent');
  if not found then raise exception 'This person is not a parent in your family'; end if;
  -- Codes they made or saw open nothing any more.
  delete from public.household_invites where household_id = p_household and used_at is null;
  delete from public.circle_invites where household_id = p_household and created_by = p_user and used_at is null;
  update public.household_members set role = 'owner' where household_id = p_household and user_id = auth.uid();
  delete from public.family_notices where created_at < now() - interval '90 days';
  insert into public.family_notices (user_id, household_id, reason) values (p_user, p_household, 'removed')
  on conflict (user_id, household_id) do update set reason = excluded.reason, created_at = now();
end;
$$;

-- What this phone's family is for the person asking: 'member', 'deleted', 'removed', or 'gone' (no longer in it, or unknown).
create or replace function public.my_family_state(p_household uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when public.is_household_member(p_household) then 'member'
    else coalesce(
      (select n.reason from public.family_notices n where n.household_id = p_household and n.user_id = auth.uid()),
      'gone')
  end;
$$;

revoke all on function
  public.delete_household(uuid),
  public.leave_family(uuid),
  public.remove_partner(uuid, uuid),
  public.my_family_state(uuid)
from public, anon;
grant execute on function
  public.delete_household(uuid),
  public.leave_family(uuid),
  public.remove_partner(uuid, uuid),
  public.my_family_state(uuid)
to authenticated;
