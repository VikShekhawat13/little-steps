// Running 20261217000001_family_circle.sql on a live database keeps every family, record and plan as it was.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { fileURLToPath } from 'node:url'; import { readFileSync } from 'node:fs'; import assert from 'node:assert/strict';
const dir = fileURLToPath(new URL('../../supabase/migrations', import.meta.url));
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`create role anon; create role authenticated; create schema auth; create schema extensions;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, created_at timestamptz default now());
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;`);
const run = (f) => db.exec(readFileSync(`${dir}/${f}.sql`, 'utf8'));
for (const f of ['20261211000001_init', '20261212000001_accounts', '20261214000001_plans', '20261214000002_two_parents', '20261216000001_suggestions']) await run(f);
const id = (n) => `00000000-0000-0000-0000-00000000000${n}`;
for (const n of [1, 2]) await db.query('insert into auth.users values ($1,$2,now())', [id(n), `u${n}@x.com`]);
const as = async (n, sql) => { await db.exec(`set app.uid='${id(n)}'; set role authenticated`); try { return (await db.query(sql)).rows; } finally { await db.exec('reset role'); } };
const H = id(9), rec = (r, h) => JSON.stringify([{ id: r, household_id: H, table_name: 'kick_session', hlc: h, device_id: 'd', deleted: false, key_version: 1, payload: 'cipher' }]);
// A family as it is today: two parents, a trial, records
await as(1, `select public.create_household('${H}')`); await as(1, `select public.create_invite('${H}','${'a'.repeat(40)}')`);
await as(2, `select public.join_household('${'a'.repeat(40)}')`); await as(1, 'select public.start_trial()');
await as(1, `select public.push_records('${rec(id(5), '0001')}'::jsonb)`); await as(2, `select public.push_records('${rec(id(6), '0001')}'::jsonb)`);
const snap = async () => JSON.stringify([await db.query('select id, created_by, created_at from public.households'), await db.query('select household_id,user_id,role,joined_at from public.household_members order by user_id'),
  await db.query('select * from public.records order by id'), await db.query('select * from public.plan_trials')].map((r) => r.rows));
const before = await snap(); const planBefore = await as(2, 'select public.my_plan() p');
await run('20261217000001_family_circle'); await run('20261217000002_circle_profiles'); await run('20261217000003_circle_privacy');
assert.equal(await snap(), before, 'nothing existing changed');
assert.deepEqual(await as(2, 'select public.my_plan() p'), planBefore, 'same plan');
// The app as it is today keeps working
assert.equal((await as(2, 'select * from public.records')).length, 2);
await as(2, `select public.push_records('${rec(id(5), '0002')}'::jsonb)`);
assert.equal((await as(1, 'select * from public.records order by server_seq desc'))[0].hlc, '0002');
await as(1, `select public.create_invite('${H}','${'b'.repeat(40)}')`);
await db.query("insert into auth.users values ($1,'u3@x.com',now())", [id(3)]);
await assert.rejects(as(3, `select public.join_household('${'b'.repeat(40)}')`), /two parents/);
assert.equal((await db.query('select * from reports.overview')).rows[0].families_with_two_parents, 1);
await run('20261217000001_family_circle'); // running it twice by mistake is harmless too
assert.equal((await as(2, 'select * from public.records')).length, 2);
console.log('EXISTING DATA OK');
