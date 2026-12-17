-- Family circle privacy:
-- 1. A relative downloads only what the parents share, plus their own blessings and who they are.
--    Other relatives' blessings, and who else is in the circle, are never sent to them.
-- 2. When a relative leaves, is removed, or deletes their account, what they wrote (who they are, and their
--    blessings) is deleted from the family's copy on the server. Parents keep what already reached their phones.
-- Changes no existing data except rows of relatives who already left. Safe to run more than once.

create or replace function public.pull_circle(p_household uuid, p_after bigint, p_limit integer default 500)
returns table (id uuid, table_name text, hlc text, device_id text, deleted boolean, key_version integer,
               payload text, author uuid, server_seq bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  parent boolean := public.is_household_member(p_household);
begin
  if not parent then
    if not public.is_circle_viewer(p_household) then raise exception 'Not a member of this family'; end if;
    if not public.family_has_plan(p_household) then return; end if;
  end if;
  return query
    select r.id, r.table_name, r.hlc, r.device_id, r.deleted, r.key_version, r.payload, r.author, r.server_seq
    from public.circle_records r
    where r.household_id = p_household and r.server_seq > p_after
      and (parent or r.table_name not in ('blessing', 'viewer') or r.author = auth.uid())
    order by r.server_seq
    limit least(greatest(p_limit, 1), 500);
end;
$$;

revoke all on function public.pull_circle(uuid, bigint, integer) from public, anon;
grant execute on function public.pull_circle(uuid, bigint, integer) to authenticated;

-- 2. A relative's membership ends (leave_circle, remove_circle_member, or their account is deleted).
create or replace function public.forget_viewer_rows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'household_members' then
    if old.role = 'viewer' then
      delete from public.circle_records r
      where r.household_id = old.household_id and r.author = old.user_id and r.table_name in ('blessing', 'viewer');
    end if;
    return old;
  end if;
  -- circle_records: the author's account was deleted first (author set to null). Their rows go too.
  if new.author is null and old.author is not null and old.table_name in ('blessing', 'viewer')
     and not exists (select 1 from public.household_members m
                     where m.household_id = old.household_id and m.role in ('owner', 'parent') and m.user_id = old.author) then
    delete from public.circle_records r where r.id = old.id;
  end if;
  return null;
end;
$$;
revoke all on function public.forget_viewer_rows() from public, anon, authenticated;

drop trigger if exists forget_viewer_rows on public.household_members;
create trigger forget_viewer_rows after delete on public.household_members
  for each row execute function public.forget_viewer_rows();

drop trigger if exists forget_viewer_rows on public.circle_records;
create trigger forget_viewer_rows after update of author on public.circle_records
  for each row execute function public.forget_viewer_rows();

-- Relatives who already left before this rule: their rows go now.
delete from public.circle_records r
where r.table_name in ('blessing', 'viewer')
  and (r.author is null
       or not exists (select 1 from public.household_members m where m.household_id = r.household_id and m.user_id = r.author));
