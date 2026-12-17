// Family circle rules (20261217000001_family_circle.sql). Run: node circle.mjs
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const dir = fileURLToPath(new URL('../../supabase/migrations', import.meta.url));
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`create role anon; create role authenticated; create schema auth; create schema extensions;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, created_at timestamptz default now());
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;`);
for (const f of ['20261211000001_init', '20261212000001_accounts', '20261214000001_plans', '20261214000002_two_parents',
  '20261216000001_suggestions', '20261217000001_family_circle', '20261217000002_circle_profiles', '20261217000003_circle_privacy']) await db.exec(readFileSync(`${dir}/${f}.sql`, 'utf8'));

// 1 mom, 2 dad, 3..9 relatives (a..g), 10 stranger
const id = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
for (let n = 1; n <= 10; n++) await db.query('insert into auth.users values ($1,$2,now())', [id(n), `u${n}@x.com`]);
const as = async (n, sql) => {
  await db.exec(`set app.uid='${n ? id(n) : ''}'; set role ${n ? 'authenticated' : 'anon'}`);
  try { return (await db.query(sql)).rows; } finally { await db.exec('reset role'); }
};
const one = async (n, sql) => Object.values((await as(n, sql))[0] ?? {})[0];
const own = async (sql) => (await db.query(sql)).rows;
const tok = (c) => c.repeat(40);
const key = (n) => `pk${n}`.padEnd(44, 'x');
const H = id(99);
const rec = (rid, table, payload = 'cipher', hlc = '0001', extra = {}) =>
  JSON.stringify([{ id: rid, household_id: H, table_name: table, hlc, device_id: 'd', deleted: false, key_version: 1, payload, ...extra }]);
let checks = 0;
const ok = async (p, re, why) => { await assert.rejects(p, re, why); checks++; };

// A family with two parents
await as(1, `select public.create_household('${H}')`);
await as(1, `select public.create_invite('${H}','${tok('p')}')`);
await as(2, `select public.join_household('${tok('p')}')`);

// No plan: no circle
await ok(as(1, `select public.create_circle_invite('${H}','${tok('a')}','qr')`), /needs the Family plan/, 'no plan');
await as(1, 'select public.start_trial()');

// Outsiders and anonymous callers can't do anything
await ok(as(0, `select public.create_circle_invite('${H}','${tok('a')}','qr')`), /permission denied/);
await ok(as(10, `select public.create_circle_invite('${H}','${tok('a')}','qr')`), /Not a member/);
for (const t of ['circle_invites', 'circle_requests', 'circle_keys', 'circle_records'])
  await ok(as(3, `select * from public.${t}`), /permission denied/, t);
await ok(as(1, `select public.create_circle_invite('${H}','short','qr')`), /too short/);
await ok(as(1, `select public.create_circle_invite('${H}','${tok('a')}','sms')`), /Unknown kind/);

// Together: QR joins at once, once
await as(1, `select public.create_circle_invite('${H}','${tok('a')}','qr')`);
assert.equal(await one(3, `select public.join_circle('${tok('a')}','${key(3)}')`), H);
await ok(as(4, `select public.join_circle('${tok('a')}','${key(4)}')`), /invalid or has expired/, 'QR is one-time');

// Apart: a link only lets someone ask
await as(2, `select public.create_circle_invite('${H}','${tok('b')}','link')`);
await ok(as(4, `select public.join_circle('${tok('b')}','${key(4)}')`), /invalid or has expired/, 'a link is not a QR');
const req = await one(4, `select public.request_circle('${tok('b')}','${key(4)}','sealed-details')`);
await ok(as(5, `select public.request_circle('${tok('b')}','${key(5)}','x')`), /invalid or has expired/, 'link is one-time');
assert.equal(await one(4, `select public.my_circle_request('${req}')`), 'waiting');
assert.equal(await one(5, `select public.my_circle_request('${req}')`), 'gone', "someone else's request");
await ok(as(4, `select public.approve_circle_request('${req}','sealed')`), /Not a member/, 'cannot approve yourself');
await ok(as(4, `select public.circle_requests_for('${H}')`), /Not a member/);
assert.equal((await as(2, `select * from public.circle_requests_for('${H}')`))[0].details, 'sealed-details');
// Waiting is not in: nothing to read
await ok(as(4, `select * from public.pull_circle('${H}', 0)`), /Not a member/);
await as(1, `select public.approve_circle_request('${req}','sealed-for-4')`);
assert.equal(await one(4, `select public.my_circle_request('${req}')`), 'approved');
assert.equal((await as(4, 'select * from public.my_circles()'))[0].sealed_key, 'sealed-for-4');
assert.equal((await as(1, `select * from public.circle_requests_for('${H}')`)).length, 0);
await ok(as(1, `select public.approve_circle_request('${req}','x')`), /no longer waiting/);

// Declining
await as(1, `select public.create_circle_invite('${H}','${tok('c')}','link')`);
const req2 = await one(10, `select public.request_circle('${tok('c')}','${key(10)}','d')`);
await as(2, `select public.decline_circle_request('${req2}')`);
assert.equal(await one(10, `select public.my_circle_request('${req2}')`), 'declined');
assert.equal((await as(10, 'select * from public.my_circles()')).length, 0);

// Viewers are not parents: no family records, no partner invite, no deleting, no plan
await ok(as(3, `select public.push_records('${rec(id(500), 'pregnancy')}'::jsonb)`), /Not a member/);
assert.equal((await as(3, 'select * from public.records')).length, 0);
assert.equal((await as(3, 'select * from public.households')).length, 0);
assert.equal((await as(3, 'select * from public.household_members')).length, 0);
await ok(as(3, `select public.create_invite('${H}','${tok('z')}')`), /Not a member/);
await ok(as(3, `select public.delete_household('${H}')`), /Not a member/);
await ok(as(3, `select public.create_circle_invite('${H}','${tok('z')}','qr')`), /Not a member/);
await ok(as(3, `select public.remove_circle_member('${H}','${id(4)}')`), /Not a member/);
await ok(as(3, `select public.set_circle_blessings('${H}', false)`), /Not a member/);
await ok(as(3, `select public.rotate_circle_key('${H}', 2, '[]')`), /Not a member/);
assert.equal((await one(3, 'select public.my_plan()')).plan, 'free', "a viewer doesn't get the family's plan");
await as(3, 'select public.start_trial()'); // their own trial, for a family of their own one day
// A viewer can't take a parent's place, and parents are still counted right
await as(1, `select public.create_invite('${H}','${tok('q')}')`);
await ok(as(3, `select public.join_household('${tok('q')}')`), /Leave the circle first/);
await ok(as(5, `select public.join_household('${tok('q')}')`), /already has two parents/);

// The shared copy: parents write, viewers read
await as(1, `select public.push_circle_records('${rec(id(600), 'week')}'::jsonb)`);
assert.equal((await as(3, `select * from public.pull_circle('${H}', 0)`)).length, 1);
await ok(as(3, `select public.push_circle_records('${rec(id(600), 'week', 'mine', '0009')}'::jsonb)`), /read-only/, "viewer can't edit");
await ok(as(3, `select public.push_circle_records('${rec(id(601), 'firsts')}'::jsonb)`), /read-only/, 'viewer writes only blessings');
await ok(as(3, `select public.push_circle_records('${rec(id(600), 'blessing', 'x', '0009')}'::jsonb)`), /read-only/, "can't take over a parent's row");
await ok(as(10, `select * from public.pull_circle('${H}', 0)`), /Not a member/);
// Blessings
await as(3, `select public.push_circle_records('${rec(id(700), 'blessing', 'love')}'::jsonb)`);
await as(3, `select public.push_circle_records('${rec(id(700), 'blessing', 'love!', '0002')}'::jsonb)`); // own one: fine
await ok(as(4, `select public.push_circle_records('${rec(id(700), 'blessing', 'hi', '0003')}'::jsonb)`), /read-only/, "someone else's blessing");
await ok(as(3, `select public.push_circle_records('${rec(id(701), 'blessing', 'x'.repeat(2049))}'::jsonb)`), /too long/);
const seen = await as(1, `select * from public.pull_circle('${H}', 0)`);
assert.equal(seen.find((r) => r.id === id(700)).author, id(3));
await as(2, `select public.push_circle_records('${rec(id(700), 'blessing', 'gone', '0005', { deleted: true })}'::jsonb)`); // a parent hides it
await as(1, `select public.set_circle_blessings('${H}', false)`);
await ok(as(3, `select public.push_circle_records('${rec(id(702), 'blessing')}'::jsonb)`), /turned off/);
// Who they are: their own row, even with blessings off; nobody else can change it
await as(3, `select public.push_circle_records('${rec(id(710), 'viewer', 'nani')}'::jsonb)`);
await ok(as(4, `select public.push_circle_records('${rec(id(710), 'viewer', 'me', '0009')}'::jsonb)`), /read-only/, "someone else's name");
assert.equal((await as(2, `select * from public.pull_circle('${H}', 0)`)).find((r) => r.id === id(710)).author, id(3));
// A relative gets only their own blessings and their own "who I am", never another relative's
const other = await as(4, `select * from public.pull_circle('${H}', 0)`);
assert.equal(other.some((r) => r.id === id(700) || r.id === id(710)), false, "another relative's rows stay hidden");
assert.equal(other.some((r) => r.id === id(600)), true, 'the shared copy still comes');
const self = await as(3, `select * from public.pull_circle('${H}', 0)`);
assert.equal(self.some((r) => r.id === id(700)) && self.some((r) => r.id === id(710)), true, 'their own rows come');
await as(1, `select public.set_circle_blessings('${H}', true)`);
await own(`insert into public.circle_records (id, household_id, table_name, hlc, device_id, payload, author)
  select gen_random_uuid(), '${H}', 'blessing', '1', 'd', 'x', '${id(3)}' from generate_series(1, 28)`);
await ok(as(3, `select public.push_circle_records('${rec(id(703), 'blessing')}'::jsonb)`), /a lot of love/, '30 a day');

// Six viewers at most
for (const n of [5, 6, 7, 8]) {
  await as(1, `select public.create_circle_invite('${H}','${tok(String.fromCharCode(100 + n))}','qr')`);
  await as(n, `select public.join_circle('${tok(String.fromCharCode(100 + n))}','${key(n)}')`);
}
await as(1, `select public.create_circle_invite('${H}','${tok('y')}','qr')`);
await ok(as(9, `select public.join_circle('${tok('y')}','${key(9)}')`), /six people/);
await as(1, `select public.create_circle_invite('${H}','${tok('x')}','link')`);
const req3 = await one(9, `select public.request_circle('${tok('x')}','${key(9)}','d')`);
await ok(as(1, `select public.approve_circle_request('${req3}','s')`), /six people/);
assert.equal((await as(1, `select * from public.circle_members('${H}')`)).length, 8);
assert.equal((await own('select * from reports.overview'))[0].circle_viewers, 6);
assert.equal((await own('select * from reports.overview'))[0].families_with_two_parents, 1);

// Removing someone, then a new key for everyone still in. What they wrote goes from the family's copy.
await as(8, `select public.push_circle_records('${rec(id(720), 'viewer', 'aunt')}'::jsonb)`);
await as(2, `select public.remove_circle_member('${H}','${id(8)}')`);
assert.equal((await own(`select * from public.circle_records where id = '${id(720)}'`)).length, 0, "removed: their name is gone");
await ok(as(8, `select * from public.pull_circle('${H}', 0)`), /Not a member/, 'removed: nothing more');
await ok(as(2, `select public.remove_circle_member('${H}','${id(1)}')`), /not in your family circle/, "can't remove a parent");
const keys = (ns) => JSON.stringify(ns.map((n) => ({ user_id: id(n), sealed_key: `v2-${n}` })));
await ok(as(1, `select public.rotate_circle_key('${H}', 2, '${keys([3, 4, 5, 6])}')`), /missing for someone/);
await ok(as(1, `select public.rotate_circle_key('${H}', 3, '${keys([3, 4, 5, 6, 7])}')`), /changed on another phone/);
await as(1, `select public.rotate_circle_key('${H}', 2, '${keys([3, 4, 5, 6, 7, 8])}')`); // 8 was removed: not given a key
assert.equal((await own(`select * from public.circle_keys where user_id = '${id(8)}'`)).length, 0);
const c3 = (await as(3, 'select * from public.my_circles()'))[0];
assert.equal(c3.key_version, 2); assert.equal(c3.sealed_key, 'v2-3'); assert.equal(c3.active, true);

// Leaving: their blessing and name go; other relatives' stay
await as(7, `select public.push_circle_records('${rec(id(721), 'blessing', 'hug')}'::jsonb)`);
await as(7, `select public.leave_circle('${H}')`);
assert.equal((await own(`select * from public.circle_records where id = '${id(721)}'`)).length, 0, 'left: their blessing is gone');
assert.equal((await own(`select * from public.circle_records where id = '${id(710)}'`)).length, 1, "others' rows stay");
await as(4, `select public.push_circle_records('${rec(id(722), 'viewer', 'uncle')}'::jsonb)`);
assert.equal((await as(7, 'select * from public.my_circles()')).length, 0);

// Plan ends: viewers are paused with what they have; parents carry on; nothing is deleted
await own(`update public.plan_trials set started_at = now() - interval '31 days'`);
const before = (await own('select count(*) n from public.circle_records'))[0].n;
await own(`update public.plan_trials set started_at = now() where user_id = '${id(3)}'`); // the relative's own trial is still running
assert.equal((await as(3, 'select * from public.my_circles()'))[0].active, false);
assert.equal((await as(3, `select * from public.pull_circle('${H}', 0)`)).length, 0, 'paused: nothing new');
assert.equal((await as(1, `select * from public.pull_circle('${H}', 0)`)).length > 0, true, 'parents still read');
await as(1, `select public.push_circle_records('${rec(id(800), 'week')}'::jsonb)`);
await ok(as(3, `select public.push_circle_records('${rec(id(704), 'blessing')}'::jsonb)`), /paused/);
await ok(as(1, `select public.create_circle_invite('${H}','${tok('w')}','qr')`), /needs the Family plan/);
assert.equal((await own('select count(*) n from public.circle_records'))[0].n, Number(before) + 1);
assert.equal((await own("select count(*) n from public.household_members where role = 'viewer'"))[0].n, 4, 'nobody removed');
// A gift brings it back
await own("select reports.give_access('u2@x.com')");
assert.equal((await as(3, 'select * from public.my_circles()'))[0].active, true);
await own("select reports.take_back('u2@x.com')");
// A relative's own gift doesn't unlock the family
await own("select reports.give_access('u3@x.com')");
assert.equal((await as(3, 'select * from public.my_circles()'))[0].active, false);

// Deleting accounts: a viewer leaving doesn't touch the family; the last parent leaving deletes it for everyone
await as(4, 'select public.delete_my_account()');
assert.equal((await own('select * from public.households')).length, 1);
assert.equal((await own(`select * from public.circle_records where id = '${id(722)}'`)).length, 0, 'account deleted: their name is gone');
assert.equal((await own(`select * from public.circle_records where id = '${id(800)}'`)).length, 1, "the parents' rows stay");
await own("select reports.delete_account('u2@x.com')");
assert.equal((await own('select * from public.households')).length, 1, 'mom is still there');
await as(1, 'select public.delete_my_account()');
assert.equal((await own('select * from public.households')).length, 0);
for (const t of ['circle_records', 'circle_keys', 'circle_requests', 'circle_invites', 'household_members'])
  assert.equal((await own(`select * from public.${t}`)).length, 0, t);
console.log(`ALL OK (${checks} refusals checked)`);
