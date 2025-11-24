/**
 * Simple in-memory LRU cache with TTL-based expiry.
 */
export declare class LruCache<T> {
    private readonly maxEntries;
    private readonly ttlMs;
    private store;
    constructor(maxEntries: number, ttlMs: number);
    get(key: string): T | undefined;
    set(key: string, value: T): void;
    private normalizeKey;
}
//# sourceMappingURL=cache.d.ts.map