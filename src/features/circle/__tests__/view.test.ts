import { familyView } from '../view';

const on = '2027-01-10';

test('expecting: the week, days to go and the shared extras', () => {
  const v = familyView(
    [
      { id: 's', kind: 'summary', data: { stage: 'expecting', family: 'The Rao family', due_date: '2027-03-01' } },
      { id: 'v', kind: 'next_visit', data: { day: '2027-01-11', kind: 'scan' } },
      { id: 'b', kind: 'bag', data: { done: 4, total: 20 } },
      { id: 'l1', kind: 'letter', data: { at: '2027-01-02T10:00:00Z', body: 'Older' } },
      { id: 'l2', kind: 'letter', data: { at: '2027-01-05T10:00:00Z', body: 'Newer' } },
    ],
    on
  );
  expect(v.family).toBe('The Rao family');
  expect(v.headline).toBe('Week 32 and 6 days');
  expect(v.lines[0]).toBe('50 days to go');
  expect(v.nextVisit).toBe('Tomorrow · Scan or test');
  expect(v.bag).toEqual({ done: 4, total: 20 });
  expect(v.letters.map((l) => l.body)).toEqual(['Newer', 'Older']);
});

test('baby: the age, newest firsts first, growth in kg and cm', () => {
  const v = familyView(
    [
      { id: 's', kind: 'summary', data: { stage: 'baby', family: null, baby: 'Asha', born_on: '2026-11-10' } },
      { id: 'f1', kind: 'first', data: { title: 'First smile', happened_on: '2026-12-20' } },
      { id: 'f2', kind: 'first', data: { title: 'First bath', happened_on: '2026-11-12' } },
      { id: 'g', kind: 'growth', data: { measured_on: '2027-01-05', weight_g: 4520, length_mm: 552 } },
    ],
    on
  );
  expect(v.headline).toBe('Asha is 8 weeks old');
  expect(v.firsts.map((f) => f.title)).toEqual(['First smile', 'First bath']);
  expect(v.growth[0].text).toBe('4.52 kg · 55.2 cm');
  expect(v.bag).toBeNull();
});

test('nothing shared yet, or damaged items, still shows a calm screen', () => {
  const v = familyView([{ id: 'x', kind: 'first', data: { title: 3 } }], on);
  expect(v.headline).toBe('Your family');
  expect(v.firsts).toEqual([]);
  expect(v.nextVisit).toBeNull();
});
