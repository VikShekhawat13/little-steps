import { handAt, ringArc } from '../ring';

it('puts midnight at the top and noon at the bottom', () => {
  const [x0, y0] = handAt(0, 100, 100, 50);
  expect(x0).toBeCloseTo(100);
  expect(y0).toBeCloseTo(50);
  const [x1, y1] = handAt(0.5, 100, 100, 50);
  expect(x1).toBeCloseTo(100);
  expect(y1).toBeCloseTo(150);
});

it('draws the long way round only for more than half a day', () => {
  expect(ringArc(0, 0.25, 100, 100, 50)).toContain(' 0 0 1 ');
  expect(ringArc(0, 0.75, 100, 100, 50)).toContain(' 0 1 1 ');
});

it('still shows a moment without a length, and never a full circle that would vanish', () => {
  expect(ringArc(0.3, 0, 100, 100, 50)).not.toContain('NaN');
  const whole = ringArc(0, 1, 100, 100, 50);
  const start = whole.slice(1).split(' A')[0];
  const end = whole.split(' ').slice(-2).join(' ');
  expect(end).not.toBe(start);
});
