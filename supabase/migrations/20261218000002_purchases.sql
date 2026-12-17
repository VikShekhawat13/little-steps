-- Little Steps 0.18.0: buying the Family plan in Google Play, through RevenueCat. Run once in the Supabase SQL
-- editor, after 20261218000001_push.sql.
--
-- The phone buys through Google Play. The server never trusts the phone about it: the 'plan-check' function
-- (supabase/functions/plan-check) asks RevenueCat, with a secret key only the server has, and saves the end date.
-- One parent's purchase covers the whole family, like a gift or the trial. We keep only the end date, the product
-- and whether it renews; RevenueCat and Google keep the payment itself.

create table if not exists public.plan_purchases (
  user_id uuid primary key references auth.users (id) on delete cascade,
  expires_at timestamptz,                  -- null: no end (not expected for a yearly plan)
  product text check (char_length(product) <= 100),
  will_renew boolean not null default true,
  checked_at timestamptz not null default now()
);

alter table public.plan_purchases enable row level security;
revoke all on public.plan_purchases from anon, authenticated;
-- No policies: only the functions below read and write it.

-- The plan for a list of people. A purchase comes first, then a gift, then the trial.
create or replace function public.plan_for(p_users uuid[])
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  paid record;
  gift record;
  trial_end timestamptz;
  trial_free boolean;
begin
  select min(t.started_at) + interval '30 days' into trial_end
  from public.plan_trials t where t.user_id = any (p_users);
  trial_free := trial_end is null;

  select p.user_id, p.expires_at, p.will_renew into paid
  from public.plan_purchases p
  where p.user_id = any (p_users) and (p.expires_at is null or p.expires_at > now())
  order by p.expires_at desc nulls first
  limit 1;
  if found then
    return jsonb_build_object('plan', 'family', 'source', 'paid', 'until', paid.expires_at, 'trial_available', trial_free,
      'paid_by_me', paid.user_id = auth.uid(), 'renews', paid.will_renew);
  end if;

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

-- ---------------------------------------------------------------------------
-- For the 'plan-check' function only (it runs with the service key).
-- ---------------------------------------------------------------------------

-- The parents of every family this person is a parent in, the person included. Same circle as my_family_users().
create or replace function public.family_parents(p_user uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select array(
    select p_user
    union
    select other.user_id
    from public.household_members mine
    join public.household_members other on other.household_id = mine.household_id
    where mine.user_id = p_user and mine.role in ('owner', 'parent') and other.role in ('owner', 'parent')
  );
$$;

-- Purchases in that circle that should be asked about again: ending within 3 days, or already ended.
create or replace function public.purchases_to_check(p_user uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select array(
    select p.user_id from public.plan_purchases p
    where p.user_id = any (public.family_parents(p_user))
      and p.expires_at is not null and p.expires_at < now() + interval '3 days'
  );
$$;

-- What RevenueCat said about one person. No entitlement: the row goes.
create or replace function public.save_purchase(p_user uuid, p_active boolean, p_expires timestamptz, p_product text, p_will_renew boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not p_active then
    delete from public.plan_purchases p where p.user_id = p_user;
    return;
  end if;
  insert into public.plan_purchases as p (user_id, expires_at, product, will_renew, checked_at)
  values (p_user, p_expires, p_product, coalesce(p_will_renew, true), now())
  on conflict (user_id) do update set
    expires_at = excluded.expires_at, product = excluded.product, will_renew = excluded.will_renew, checked_at = now();
end;
$$;

-- The answer my_plan() would give that person.
create or replace function public.plan_of(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  answer jsonb := public.plan_for(public.family_parents(p_user));
begin
  -- auth.uid() is empty here, so say who paid ourselves.
  if answer ->> 'source' = 'paid' then
    answer := answer || jsonb_build_object('paid_by_me', exists (
      select 1 from public.plan_purchases p where p.user_id = p_user and (p.expires_at is null or p.expires_at > now())));
  end if;
  return answer;
end;
$$;

revoke all on function public.family_parents(uuid), public.purchases_to_check(uuid),
  public.save_purchase(uuid, boolean, timestamptz, text, boolean), public.plan_of(uuid) from public, anon, authenticated;
grant execute on function public.family_parents(uuid), public.purchases_to_check(uuid),
  public.save_purchase(uuid, boolean, timestamptz, text, boolean), public.plan_of(uuid) to service_role;
