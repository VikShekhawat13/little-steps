-- Little Steps 0.15.0: Family circle, part 2. Run once in the Supabase SQL editor, after 20261217000001_family_circle.sql.
--
-- A relative's phone can now also keep one encrypted 'viewer' entry: who they are (for example "Nani, Sushila"),
-- so both parents see it, also for someone who joined by QR. It works even when blessings are turned off.
-- Nothing else changes, and no data is touched.

-- Parents write anything in the shared copy, and can delete a blessing to hide it.
-- Viewers write only their own rows: blessings (only while blessings are on) and 'viewer', who they are
-- (for example "Nani, Sushila"), so both parents see it. Small, at most 30 a day, only while the plan is on.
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
      if r.table_name not in ('blessing', 'viewer') then raise exception 'Family circle is read-only'; end if;
      if old_author is not null and old_author <> uid then raise exception 'Family circle is read-only'; end if;
      if char_length(r.payload) > 2048 then raise exception 'This message is too long'; end if;
      if r.table_name = 'blessing' and not (select h.circle_blessings from public.households h where h.id = r.household_id) then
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
