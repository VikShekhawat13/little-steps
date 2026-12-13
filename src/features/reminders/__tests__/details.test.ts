import { planAfterVisits, planDetails, planSetReminders } from '../details';

const at = (d: number, h: number, m = 0) => new Date(2030, 0, d, h, m);
const iso = (d: number, h: number, m = 0) => at(d, h, m).toISOString();
const o = { delayMin: 45, quietFrom: 21, quietTo: 8 };
const one = (d: number, h: number, m = 0, id = 'a') => ({ id, savedAt: iso(d, h, m) });

describe('kind notes to add details', () => {
  it('comes once, 45 minutes later, and opens that entry', () => {
    const p = planDetails([one(2, 10)], [], o, at(2, 10))!;
    expect(p.at).toEqual(at(2, 10, 45));
    expect(p.url).toBe('/care/baby-log?id=a');
    expect(planDetails([], [], o, at(2, 10))).toBeNull();
  });
  it('several entries share one note', () => {
    const p = planDetails([one(2, 10), one(2, 10, 20, 'b')], [], o, at(2, 10, 20))!;
    expect(p).toMatchObject({ at: at(2, 10, 45), ids: ['a', 'b'], url: '/care/details', title: 'You caught 2 moments today' });
  });
  it('night entries wait until the morning', () => {
    for (const w of [one(2, 23), one(3, 2), one(2, 20, 30)]) expect(planDetails([w], [], o, new Date(w.savedAt))!.at).toEqual(at(3, 8));
    expect(planDetails([one(3, 2)], [], o, at(3, 2))!.body).toBe('Last night is saved. Anything to add?');
  });
  it('at most two a day; the next one waits for the morning', () => {
    const sent = [at(2, 9), at(2, 12)];
    expect(planDetails([one(2, 14)], sent, o, at(2, 14))!.at).toEqual(at(3, 8));
    expect(planDetails([one(2, 14)], sent.slice(1), o, at(2, 14))!.at).toEqual(at(2, 14, 45));
  });
  it('never goes off the moment the app is opened', () => {
    expect(planDetails([one(2, 10)], [], o, at(2, 15))!.at.getTime()).toBeGreaterThan(at(2, 15).getTime());
  });
  it('asks about measurements after a visit to baby’s doctor only', () => {
    const visits = [{ starts_at: iso(3, 10), kind: 'baby' }, { starts_at: iso(3, 10), kind: 'scan' }, { starts_at: iso(4, 19), kind: 'baby' }, { starts_at: iso(1, 10), kind: 'baby' }];
    expect(planAfterVisits(visits, o, at(2, 9)).map((r) => r.at)).toEqual([at(3, 13), at(5, 8)]);
  });
});

describe('reminders a parent sets', () => {
  it('count from the start of the last feed, also at night, once for twins', () => {
    const r = planSetReminders([iso(2, 23), iso(2, 23, 5)], [], 180, at(2, 23, 10));
    expect(r.map((x) => x.at)).toEqual([at(3, 2)]);
    expect(planSetReminders([iso(2, 10)], [], null, at(2, 11))).toEqual([]);
    expect(planSetReminders([iso(2, 10)], [], 180, at(2, 14))).toEqual([]);
  });
  it('a medicine logged again needs no reminder', () => {
    const m = { id: 'm', at: iso(2, 10), hours: 6 };
    expect(planSetReminders([], [{ ...m, again: false }], null, at(2, 11)).map((x) => x.at)).toEqual([at(2, 16)]);
    expect(planSetReminders([], [{ ...m, again: true }], null, at(2, 11))).toEqual([]);
  });
});

it('words are kind and say nothing about the baby', () => {
  const all = [
    planDetails([one(2, 10)], [], o, at(2, 10)),
    planDetails([one(2, 10), one(2, 11, 0, 'b')], [], o, at(2, 11)),
    planDetails([one(2, 23)], [], o, at(2, 23)),
    planDetails([one(2, 14)], [at(2, 9), at(2, 12)], o, at(2, 14)),
    ...planAfterVisits([{ starts_at: iso(3, 10), kind: 'baby' }], o, at(2, 9)),
    ...planSetReminders([iso(2, 10)], [{ id: 'm', at: iso(2, 10), hours: 6, again: false }], 120, at(2, 10)),
  ].map((r) => `${r!.title} ${r!.body}`);
  expect(all).toHaveLength(7);
  for (const t of all) expect(t).not.toMatch(/forg[eo]t|missing|missed|incomplete|overdue|still need|haven.t|feed|nappy|medicine|sleep|baby/i);
});
