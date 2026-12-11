export interface RateLimitStatus {
  allowed: boolean;
  /** Seconds until the window resets (0 when allowed). */
  retryAfterSec: number;
}

/** Fixed-window counter keyed by an arbitrary string (e.g. `login:<ip>`). */
export interface RateLimiter {
  /** Returns whether another attempt is allowed, without counting one. */
  check(key: string): Promise<RateLimitStatus>;
  /** Counts one attempt against the key. */
  hit(key: string): Promise<void>;
  /** Clears the key (e.g. after a successful login). */
  reset(key: string): Promise<void>;
}

export interface RateLimitConfig {
  limit: number;
  windowMs: number;
}

interface Bucket {
  count: number;
  windowStart: number;
}

/**
 * In-memory limiter. On serverless platforms each instance keeps its own map,
 * so the app uses the Postgres-backed limiter instead; this one backs unit tests.
 */
export function createMemoryRateLimiter(
  { limit, windowMs }: RateLimitConfig,
  now: () => number = Date.now
): RateLimiter {
  const buckets = new Map<string, Bucket>();

  const current = (key: string): Bucket | undefined => {
    const bucket = buckets.get(key);
    if (bucket && now() - bucket.windowStart >= windowMs) {
      buckets.delete(key);
      return undefined;
    }
    return bucket;
  };

  return {
    async check(key) {
      const bucket = current(key);
      if (!bucket || bucket.count < limit) return { allowed: true, retryAfterSec: 0 };
      const retryAfterMs = bucket.windowStart + windowMs - now();
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil(retryAfterMs / 1000)) };
    },
    async hit(key) {
      const bucket = current(key);
      if (bucket) bucket.count += 1;
      else buckets.set(key, { count: 1, windowStart: now() });
    },
    async reset(key) {
      buckets.delete(key);
    },
  };
}
