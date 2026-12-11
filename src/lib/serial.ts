/**
 * Runs async jobs one after another, in the order they were queued.
 * Used for database writes: rapid taps (e.g. the kick counter) must not
 * start a second transaction while the first is still open.
 */
export function createSerialQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return function run<T>(job: () => Promise<T>): Promise<T> {
    const result = tail.then(job, job);
    tail = result.catch(() => undefined);
    return result;
  };
}
