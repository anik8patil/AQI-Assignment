"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LruCache = void 0;
/**
 * Simple in-memory LRU cache with TTL-based expiry.
 */
class LruCache {
    constructor(maxEntries, ttlMs) {
        this.maxEntries = maxEntries;
        this.ttlMs = ttlMs;
        this.store = new Map();
    }
    get(key) {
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
    set(key, value) {
        const normalizedKey = this.normalizeKey(key);
        if (this.store.has(normalizedKey)) {
            this.store.delete(normalizedKey);
        }
        else if (this.store.size >= this.maxEntries) {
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
    normalizeKey(key) {
        return key.trim().toLowerCase();
    }
}
exports.LruCache = LruCache;
//# sourceMappingURL=cache.js.map