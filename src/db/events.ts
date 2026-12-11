type Listener = (tables: ReadonlySet<string>) => void;

const listeners = new Set<Listener>();

/** Tells screens that rows in these tables changed, so their queries re-run. */
export const dbEvents = {
  emit(...tables: string[]) {
    const set = new Set(tables);
    listeners.forEach((l) => l(set));
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
