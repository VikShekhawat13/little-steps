-- Little Steps 0.12.0: at most two parents in a family. Run once in the Supabase SQL editor.
-- Until now only the app said so; a shared invite could have let more people in.
-- Families that already have more keep working. Nobody is removed.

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
  -- One at a time for each family, so two people can't both take the last place.
  perform 1 from public.households where id = inv.household_id for update;
  if not exists (select 1 from public.household_members where household_id = inv.household_id and user_id = uid)
     and (select count(*) from public.household_members where household_id = inv.household_id) >= 2 then
    raise exception 'This family already has two parents.';
  end if;
  insert into public.household_members (household_id, user_id, role)
  values (inv.household_id, uid, 'parent')
  on conflict do nothing;
  update public.household_invites set used_by = uid, used_at = now() where token_hash = inv.token_hash;
  return inv.household_id;
end;
$$;

revoke all on function public.join_household(text) from public, anon;
grant execute on function public.join_household(text) to authenticated;

-- For the owner: when someone who can't open the app any more asks by email, from the address of the account.
-- select reports.delete_account('parent@example.com');
-- Does the same as "Delete my account" in the app. It can't be undone.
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
  where exists (select 1 from public.household_members m where m.household_id = h.id and m.user_id = uid)
    and (select count(*) from public.household_members m where m.household_id = h.id) = 1;
  delete from auth.users where id = uid;
  return 'Deleted';
end;
$$;

revoke all on all functions in schema reports from public, anon, authenticated;
