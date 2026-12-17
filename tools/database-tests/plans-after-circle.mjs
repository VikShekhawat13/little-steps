import { PGlite } from '@electric-sql/pglite';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const dir = new URL('../../supabase/migrations', import.meta.url);
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
const db = new PGlite({ extensions: { pgcrypto } });
// A small stand-in for what Supabase provides.
await db.exec(`
  create role anon; create role authenticated;
  create schema auth; create schema extensions;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, created_at timestamptz default now());
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`);
for (const f of ['20261211000001_init.sql', '20261212000001_accounts.sql', '20261214000001_plans.sql', '20261214000002_two_parents.sql', '20261216000001_suggestions.sql', '20261217000001_family_circle.sql']) {
  let sql = readFileSync(`${fileURLToPath(dir)}/${f}`, 'utf8').replace('create extension if not exists pgcrypto with schema extensions;', '');
  await db.exec(sql);
}
const id = (n) => `00000000-0000-0000-0000-00000000000${n}`;
for (const [n, mail, ok] of [[1, 'mom@x.com', 1], [2, 'dad@x.com', 1], [3, 'other@x.com', 1], [4, 'unconfirmed@x.com', 0]])
  await db.query('insert into auth.users values ($1,$2,$3)', [id(n), mail, ok ? new Date() : null]);
await db.exec(`insert into public.households (id) values ('${id(9)}');
  insert into public.household_members (household_id, user_id) values ('${id(9)}','${id(1)}'),('${id(9)}','${id(2)}')`);

const as = async (n, sql) => {
  await db.exec(`set app.uid = '${n ? id(n) : ''}'; set role ${n ? 'authenticated' : 'anon'}`);
  try { return (await db.query(sql)).rows[0]; } finally { await db.exec('reset role'); }
};
const plan = async (n) => (await as(n, 'select public.my_plan() p')).p;
const own = async (sql) => (await db.query(sql)).rows;

assert.deepEqual(await plan(1), { plan: 'free', source: null, until: null, trial_available: true });
await assert.rejects(as(0, 'select public.my_plan()'), /permission denied/);
await assert.rejects(as(0, 'select public.start_trial()'), /permission denied/);
for (const q of ['select * from reports.gifts', "select reports.give_access('other@x.com')", 'select * from reports.gift_list', 'select * from public.plan_trials',
  `insert into public.plan_trials (user_id) values ('${id(3)}')`, 'select public.my_family_users()'])
  await assert.rejects(as(3, q), /permission denied/, q);

// Gift: typed messily, reaches the partner, not others
console.log((await own("select reports.give_access('  Mom@X.com ', 'cousin') m"))[0].m);
assert.equal((await plan(1)).source, 'gift'); assert.equal((await plan(2)).source, 'gift'); assert.equal((await plan(1)).until, null);
assert.equal((await plan(3)).plan, 'free');
await assert.rejects(own("select reports.give_access('not an email')"), /check/);
// With an end: last day counts
await own("select reports.give_access('mom@x.com', null, (now() at time zone 'Asia/Kolkata')::date)");
assert.equal((await plan(2)).plan, 'family'); assert.ok((await plan(2)).until);
assert.equal((await own('select note from reports.gifts'))[0].note, 'cousin');
await own("select reports.give_access('mom@x.com', null, (now() at time zone 'Asia/Kolkata')::date - 1)");
assert.equal((await plan(2)).plan, 'free');
assert.equal((await own('select status from reports.gift_list'))[0].status, 'ended');
// Two gifts in a family: the endless one wins
await own("select reports.give_access('dad@x.com')"); await own("select reports.give_access('mom@x.com', null, current_date + 9)");
assert.equal((await plan(1)).until, null);
// Unconfirmed address gets nothing
await own("select reports.give_access('unconfirmed@x.com')"); assert.equal((await plan(4)).plan, 'free');
console.log((await own("select reports.take_back('DAD@x.com ') m"))[0].m, '|', (await own("select reports.take_back('nobody@x.com') m"))[0].m);
await own("select reports.take_back('mom@x.com')");
// Trial: once for the family
let t = (await as(1, 'select public.start_trial() p')).p;
assert.equal(t.source, 'trial'); assert.equal(Math.round((new Date(t.until) - Date.now()) / 864e5), 30); assert.equal(t.trial_available, false);
assert.equal((await as(2, 'select public.start_trial() p')).p.until, t.until);
assert.equal((await own('select * from public.plan_trials')).length, 1);
await own("update public.plan_trials set started_at = now() - interval '31 days'");
assert.deepEqual(await plan(2), { plan: 'free', source: null, until: null, trial_available: false });
assert.equal((await as(2, 'select public.start_trial() p')).p.plan, 'free');
assert.deepEqual((await own('select * from reports.trials'))[0], { running: 0, ended: 1 });
// Forgetting
await own("select reports.give_access('never@x.com')"); await own("select reports.give_access('other@x.com')");
await own("update reports.gifts set added_at = now() - interval '91 days'");
assert.equal((await own('select reports.forget_unused_gifts() n'))[0].n, 2);
assert.equal((await plan(3)).source, 'gift');
await as(3, 'select public.delete_my_account()');
assert.equal((await own('select * from reports.gifts')).length, 0);
assert.equal((await own(`select * from auth.users where id='${id(3)}'`)).length, 0);
console.log('ALL OK');
