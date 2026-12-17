/** When the Family plan is mentioned, and what the comparison says. */
import { COMPARE, familyNudge, isReason, nudgeKey, REASONS, trialEndedPopup } from '../compare';

const DAY = 86_400_000;
const now = Date.parse('2027-06-10T12:00:00Z');

describe('the comparison', () => {
  it('never takes anything away from Free that is free today', () => {
    const free = COMPARE.filter((r) => r.free === true).map((r) => r.label);
    expect(free).toEqual(expect.arrayContaining([expect.stringContaining('Note down everything'), expect.stringContaining('Both parents')]));
    expect(COMPARE.every((r) => r.family !== false)).toBe(true);
  });

  it('knows each reason, and falls back for anything else', () => {
    expect(isReason('names')).toBe(true);
    expect(isReason('nonsense')).toBe(false);
    expect(REASONS['trial-ended'].body).toContain('still here');
  });
});

describe('Today mentions Family', () => {
  const base = { limited: true, family: false, calm: false, firstUsedAt: new Date(now - 5 * DAY).toISOString(), now };
  it('only on Free, after a few days, never in the calm weeks', () => {
    expect(familyNudge(base)).toBe(true);
    expect(familyNudge({ ...base, family: true })).toBe(false);
    expect(familyNudge({ ...base, limited: false })).toBe(false);
    expect(familyNudge({ ...base, calm: true })).toBe(false);
    expect(familyNudge({ ...base, firstUsedAt: new Date(now - DAY).toISOString() })).toBe(false);
  });

  it('"Done" hides it for 14 days', () => {
    expect(nudgeKey(now)).toBe(nudgeKey(now + DAY));
    expect(nudgeKey(now)).not.toBe(nudgeKey(now + 14 * DAY));
  });
});

describe('when a trial ends', () => {
  const until = new Date(now - DAY).toISOString();
  const base = { limited: true, family: false, calm: false, trialUntil: until, shownFor: null, now };
  it('opens the comparison once, within a week', () => {
    expect(trialEndedPopup(base)).toBe(true);
    expect(trialEndedPopup({ ...base, shownFor: until })).toBe(false);
    expect(trialEndedPopup({ ...base, now: now + 8 * DAY })).toBe(false);
    // Still running, bought since, or a new baby: no.
    expect(trialEndedPopup({ ...base, trialUntil: new Date(now + DAY).toISOString() })).toBe(false);
    expect(trialEndedPopup({ ...base, family: true })).toBe(false);
    expect(trialEndedPopup({ ...base, calm: true })).toBe(false);
  });
});
