/**
 * Hybrid logical clock. Values sort as plain strings, so "latest edit wins" stays correct
 * even if a phone's clock is a little behind. Format: <ms:15>:<counter:5>:<deviceId>
 */
export class HybridClock {
  private ms = 0;
  private counter = 0;

  constructor(private readonly deviceId: string) {}

  now(wallMs: number = Date.now()): string {
    if (wallMs > this.ms) {
      this.ms = wallMs;
      this.counter = 0;
    } else {
      this.counter += 1;
    }
    return HybridClock.format(this.ms, this.counter, this.deviceId);
  }

  /** Move forward past a value received from another device (used by sync in M2). */
  receive(remote: string, wallMs: number = Date.now()): void {
    const { ms, counter } = HybridClock.parse(remote);
    const max = Math.max(this.ms, ms, wallMs);
    if (max === this.ms && max === ms) this.counter = Math.max(this.counter, counter) + 1;
    else if (max === ms) this.counter = counter + 1;
    else if (max === this.ms) this.counter += 1;
    else this.counter = 0;
    this.ms = max;
  }

  static format(ms: number, counter: number, deviceId: string): string {
    return `${String(ms).padStart(15, '0')}:${String(counter).padStart(5, '0')}:${deviceId}`;
  }

  static parse(value: string): { ms: number; counter: number; deviceId: string } {
    const [ms, counter, ...rest] = value.split(':');
    return { ms: Number(ms), counter: Number(counter), deviceId: rest.join(':') };
  }
}
