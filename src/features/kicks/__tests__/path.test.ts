import { smoothPath, STEPS, toGoal } from '../path';

it('has a place for each of the 10 movements, inside the area', () => {
  expect(STEPS).toHaveLength(10);
  for (const [x, y] of STEPS) {
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(1);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(1);
  }
});

it('draws one smooth line through all points', () => {
  const d = smoothPath([[0, 0], [10, 10], [20, 0]]);
  expect(d.startsWith('M0.0 0.0')).toBe(true);
  expect(d.match(/C/g)).toHaveLength(2);
  expect(d.endsWith('20.0 0.0')).toBe(true);
  expect(smoothPath([[1, 1]])).toBe('');
});

it('says how many are left, and never that something failed', () => {
  expect(toGoal(3, 10)).toBe('7 more to reach 10');
  expect(toGoal(12, 10)).toBe('You reached 10. Keep counting or tap Finish.');
});
