type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

/**
 * Simple in-memory LRU cache with TTL-based expiry.
 */
export class LruCache<T> {
  private store = new Map<string, CacheEntry<T>>();

  constructor(
    private readonly maxEntries: number,
    private readonly ttlMs: number
  ) {}

  get(key: string): T | undefined {
    const normalizedKey = this.normalizeKey(key);
    const entry = this.store.get(normalizedKey);

    if (!entry) {
      return undefined;
    }

    if (Date.now() > entry.expiresAt) {
      this.store.delete(normalizedKey);
      return undefined;
    }

    // refresh LRU order
    this.store.delete(normalizedKey);
    this.store.set(normalizedKey, entry);
    return entry.value;
  }

  set(key: string, value: T): void {
    const normalizedKey = this.normalizeKey(key);

    if (this.store.has(normalizedKey)) {
      this.store.delete(normalizedKey);
    } else if (this.store.size >= this.maxEntries) {
      // delete the oldest entry
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(normalizedKey, {
      value,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  private normalizeKey(key: string): string {
    return key.trim().toLowerCase();
  }
}

