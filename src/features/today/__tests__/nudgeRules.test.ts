import { laterFrom, pickNudge } from '../nudgeRules';

const DAY = 86_400_000;
const now = Date.parse('2027-02-10T10:00:00Z');
const base = { now, sessionStart: now - 60_000, firstUsedAt: new Date(now - 2 * DAY).toISOString(), answers: {}, syncConfigured: true, syncOn: false, usageConfigured: true, usageOn: false };

it('asks about backup first, from the second day', () => {
  expect(pickNudge(base)).toBe('sync');
  expect(pickNudge({ ...base, firstUsedAt: new Date(now - 3_600_000).toISOString() })).toBe('usage');
});

it('asks about usage statistics only when they are off', () => {
  expect(pickNudge({ ...base, syncOn: true })).toBe('usage');
  expect(pickNudge({ ...base, syncOn: true, usageOn: true })).toBeNull();
});

it('waits after "Remind me later" and stops after "Don\'t show again"', () => {
  expect(pickNudge({ ...base, answers: { sync: { later: laterFrom('sync', now) } } })).toBe('usage');
  expect(pickNudge({ ...base, answers: { sync: { later: laterFrom('sync', now - 4 * DAY) } } })).toBe('sync');
  expect(pickNudge({ ...base, answers: { sync: { never: true }, usage: { never: true } } })).toBeNull();
});

it('asks for an idea after two weeks', () => {
  const done = { ...base, syncOn: true, usageOn: true };
  expect(pickNudge(done)).toBeNull();
  expect(pickNudge({ ...done, firstUsedAt: new Date(now - 15 * DAY).toISOString() })).toBe('suggest');
});

it('never asks about backup or statistics in a build without them', () => {
  expect(pickNudge({ ...base, syncConfigured: false, usageConfigured: false })).toBeNull();
});

it('waits with the statistics question until the app opens again after setup', () => {
  const firstUsedAt = new Date(now - 30_000).toISOString();
  expect(pickNudge({ ...base, syncOn: true, firstUsedAt, sessionStart: now - 60_000 })).toBeNull();
  expect(pickNudge({ ...base, syncOn: true, firstUsedAt, sessionStart: now - 10_000 })).toBe('usage');
});
