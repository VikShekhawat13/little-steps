import { buildCircleItems, NOTHING_EXTRA, planCirclePush, readShare, type CircleSource } from '../items';

const now = Date.parse('2027-01-10T09:00:00');
const expecting: CircleSource = {
  nickname: 'Team Bump',
  pregnancy: { due_date: '2027-05-20' },
  child: null,
  appointments: [
    { starts_at: '2027-01-09T10:00:00', kind: 'checkup' }, // over
    { starts_at: '2027-02-01T10:00:00', kind: 'scan' },
    { starts_at: '2027-01-12T11:30:00', kind: 'checkup' },
  ],
  bag: { done: 14, total: 20 },
  vaccines: [],
  firsts: [],
  growth: [],
  letters: [{ id: 'l1', at: '2027-01-01T08:00:00Z', body: 'Dear little one' }],
};
const baby: CircleSource = {
  ...expecting,
  child: { nickname: 'Mini', birth_date: '2027-05-18' },
  appointments: [],
  vaccines: [
    { name: 'BCG', due_date: '2020-01-01', status: 'done' },
    { name: 'OPV 1', due_date: '2099-07-01', status: 'planned' },
    { name: 'Hep B 2', due_date: '2099-06-29', status: 'planned' },
  ],
  firsts: [{ id: 'f1', title: 'First smile', happened_on: '2027-06-20' }],
  growth: [{ id: 'g1', measured_on: '2027-06-01', weight_g: 4100, length_mm: 540 }],
};
const all = { visits: true, bag: true, firsts: true, growth: true, vaccines: true, letters: true };

describe('what the family circle sees', () => {
  it('shares only the week when nothing else is switched on', () => {
    const items = buildCircleItems(expecting, NOTHING_EXTRA, now);
    expect(items).toEqual([
      { kind: 'summary', id: null, data: { stage: 'expecting', family: 'Team Bump', due_date: '2027-05-20' } },
    ]);
  });

  it('shares the next visit as a day and kind only', () => {
    const items = buildCircleItems(expecting, { ...NOTHING_EXTRA, visits: true }, now);
    expect(items[1]).toEqual({ kind: 'next_visit', id: null, data: { day: '2027-01-12', kind: 'checkup' } });
  });

  it('shares bag progress while expecting, never once baby is here', () => {
    expect(buildCircleItems(expecting, all, now).find((i) => i.kind === 'bag')?.data).toEqual({ done: 14, total: 20 });
    expect(buildCircleItems(baby, all, now).find((i) => i.kind === 'bag')).toBeUndefined();
  });

  it('with baby: name, age, the next planned vaccine, firsts and growth', () => {
    const items = buildCircleItems(baby, all, now);
    expect(items[0].data).toEqual({ stage: 'baby', family: 'Team Bump', baby: 'Mini', born_on: '2027-05-18' });
    expect(items.find((i) => i.kind === 'next_vaccine')?.data).toEqual({ name: 'Hep B 2', due_date: '2099-06-29' });
    expect(items.find((i) => i.kind === 'first')).toEqual({ kind: 'first', id: 'f1', data: { title: 'First smile', happened_on: '2027-06-20' } });
    expect(items.find((i) => i.kind === 'growth')?.data).toEqual({ measured_on: '2027-06-01', weight_g: 4100, length_mm: 540 });
  });

  it('never carries notes, places or anything not listed', () => {
    const withNotes = {
      ...baby,
      appointments: [{ starts_at: '2099-01-01T10:00:00', kind: 'checkup', place: 'City Hospital', note: 'private' }],
      firsts: [{ id: 'f1', title: 'First smile', happened_on: '2027-06-20', note: 'private' }],
    } as unknown as CircleSource;
    const text = JSON.stringify(buildCircleItems(withNotes, all, now));
    expect(text).not.toContain('private');
    expect(text).not.toContain('City Hospital');
  });

  it('letters only when ticked', () => {
    expect(buildCircleItems(expecting, { ...all, letters: false }, now).some((i) => i.kind === 'letter')).toBe(false);
    expect(buildCircleItems(expecting, all, now).some((i) => i.kind === 'letter')).toBe(true);
  });

  it('reads saved choices safely', () => {
    expect(readShare(null)).toEqual(NOTHING_EXTRA);
    expect(readShare('not json')).toEqual(NOTHING_EXTRA);
    expect(readShare('{"firsts":true,"visits":"yes","extra":true}')).toEqual({ ...NOTHING_EXTRA, firsts: true });
  });
});

describe('what has to go up', () => {
  const items = buildCircleItems(baby, all, now);
  const sentFrom = (plan: ReturnType<typeof planCirclePush>) => new Map(plan.map((p) => [p.id, { kind: p.kind, hash: p.hash }]));

  it('everything the first time, nothing when unchanged', () => {
    const first = planCirclePush('fam', items, new Map(), 'fp1');
    expect(first).toHaveLength(items.length);
    expect(planCirclePush('fam', items, sentFrom(first), 'fp1')).toHaveLength(0);
  });

  it('only the item that changed', () => {
    const sent = sentFrom(planCirclePush('fam', items, new Map(), 'fp1'));
    const changed = buildCircleItems({ ...baby, growth: [{ ...baby.growth[0], weight_g: 4200 }] }, all, now);
    const plan = planCirclePush('fam', changed, sent, 'fp1');
    expect(plan.map((p) => p.kind)).toEqual(['growth']);
  });

  it('deletes what is switched off, once', () => {
    const sent = sentFrom(planCirclePush('fam', items, new Map(), 'fp1'));
    const fewer = buildCircleItems(baby, { ...all, firsts: false, growth: false }, now);
    const plan = planCirclePush('fam', fewer, sent, 'fp1');
    expect(plan.map((p) => [p.kind, p.deleted]).sort()).toEqual([['first', true], ['growth', true]]);
    expect(plan.every((p) => JSON.stringify(p.data) === '{}')).toBe(true);
    const after = new Map([...sent, ...sentFrom(plan)]);
    expect(planCirclePush('fam', fewer, after, 'fp1')).toHaveLength(0);
  });

  it('a new key sends everything again, deletions included', () => {
    const sent = sentFrom(planCirclePush('fam', items, new Map(), 'fp1'));
    expect(planCirclePush('fam', items, sent, 'fp2')).toHaveLength(items.length);
  });
});
