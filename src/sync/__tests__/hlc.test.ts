import { HybridClock } from '../hlc';

describe('HybridClock', () => {
  it('produces increasing values even when the wall clock stalls or goes back', () => {
    const clock = new HybridClock('dev-a');
    const a = clock.now(1000);
    const b = clock.now(1000);
    const c = clock.now(900);
    expect(a < b).toBe(true);
    expect(b < c).toBe(true);
  });

  it('jumps ahead of a newer remote value', () => {
    const clock = new HybridClock('dev-a');
    clock.now(1000);
    clock.receive(HybridClock.format(5000, 3, 'dev-b'), 1200);
    const next = HybridClock.parse(clock.now(1300));
    expect(next.ms).toBe(5000);
    expect(next.counter).toBe(5);
  });

  it('round-trips format/parse', () => {
    expect(HybridClock.parse(HybridClock.format(42, 7, 'x:y'))).toEqual({ ms: 42, counter: 7, deviceId: 'x:y' });
  });
});
