type TimedMapEntry<T> = {
  data: T;
  storedAt: number;
};

const monotonicNow = () => {
  const value = globalThis.performance?.now?.();
  return Number.isFinite(value) ? value : Date.now();
};

export function createTimedMap<K, T>(ttlMs: number) {
  const entries = new Map<K, TimedMapEntry<T>>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let scheduledExpiry = Infinity;

  const cancelTimer = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    scheduledExpiry = Infinity;
  };

  const prune = (now: number) => {
    let nextExpiry = Infinity;
    for (const [key, entry] of entries) {
      const ageMs = now - entry.storedAt;
      if (ageMs < 0 || ageMs >= ttlMs) {
        entries.delete(key);
      } else {
        nextExpiry = Math.min(nextExpiry, entry.storedAt + ttlMs);
      }
    }

    if (nextExpiry === scheduledExpiry) return;
    cancelTimer();
    if (nextExpiry === Infinity) return;

    scheduledExpiry = nextExpiry;
    timer = setTimeout(() => {
      timer = undefined;
      scheduledExpiry = Infinity;
      prune(monotonicNow());
    }, nextExpiry - now);
    if (typeof timer === 'object') timer.unref();
  };

  return {
    get size() {
      return entries.size;
    },
    get(key: K): T | undefined {
      prune(monotonicNow());
      return entries.get(key)?.data;
    },
    set(key: K, data: T) {
      const now = monotonicNow();
      entries.set(key, { data, storedAt: now });
      prune(now);
    },
    deleteWhere(matches: (key: K) => boolean) {
      for (const key of entries.keys()) {
        if (matches(key)) entries.delete(key);
      }
      prune(monotonicNow());
    },
    clear() {
      entries.clear();
      cancelTimer();
    },
  };
}
