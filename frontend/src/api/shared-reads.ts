// Short-lived, in-memory reads only. Never persist account data in browser storage.
export function createSharedReads(now: () => number = Date.now) {
  type Entry = { promise: Promise<unknown>; expiresAt: number; pending: boolean };
  const entries = new Map<string, Entry>();
  return {
    clear() { entries.clear(); },
    read<T>(key: string, load: () => Promise<T>, lifetime = 15_000): Promise<T> {
      for (const [name, value] of entries) if (!value.pending && value.expiresAt <= now()) entries.delete(name);
      const existing = entries.get(key);
      if (existing) return existing.promise as Promise<T>;
      const entry: Entry = { promise: Promise.resolve(), expiresAt: 0, pending: true };
      // Set the entry before calling load, including synchronous rejection paths.
      entries.set(key, entry);
      entry.promise = Promise.resolve().then(load).then(value => {
        entry.pending = false;
        entry.expiresAt = now() + lifetime;
        return value;
      }, error => {
        if (entries.get(key) === entry) entries.delete(key);
        throw error;
      });
      return entry.promise as Promise<T>;
    },
  };
}
