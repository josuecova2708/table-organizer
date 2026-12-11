import type { PrismaClient } from '@prisma/client';
import type { RateLimitConfig, RateLimiter } from '@/lib/rate-limit';

/**
 * Fixed-window limiter stored in the RateLimitBucket table, so the count is
 * shared by every serverless instance. `hit` is a single atomic upsert: a
 * bucket whose window has expired restarts at 1 instead of incrementing.
 */
export function createPostgresRateLimiter(
  db: PrismaClient,
  { limit, windowMs }: RateLimitConfig
): RateLimiter {
  const windowSec = windowMs / 1000;

  return {
    async check(key) {
      const bucket = await db.rateLimitBucket.findUnique({ where: { key } });
      if (!bucket) return { allowed: true, retryAfterSec: 0 };

      const resetsAt = bucket.windowStart.getTime() + windowMs;
      const now = Date.now();
      if (now >= resetsAt || bucket.count < limit) return { allowed: true, retryAfterSec: 0 };
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((resetsAt - now) / 1000)) };
    },

    async hit(key) {
      await db.$executeRaw`
        INSERT INTO "RateLimitBucket" ("key", "count", "windowStart")
        VALUES (${key}, 1, NOW())
        ON CONFLICT ("key") DO UPDATE SET
          "count" = CASE
            WHEN "RateLimitBucket"."windowStart" <= NOW() - make_interval(secs => ${windowSec})
            THEN 1
            ELSE "RateLimitBucket"."count" + 1
          END,
          "windowStart" = CASE
            WHEN "RateLimitBucket"."windowStart" <= NOW() - make_interval(secs => ${windowSec})
            THEN NOW()
            ELSE "RateLimitBucket"."windowStart"
          END`;
    },

    async reset(key) {
      await db.rateLimitBucket.deleteMany({ where: { key } });
    },
  };
}

/** Deletes buckets idle for longer than `olderThanMs` (run from the daily cron). */
export async function pruneRateLimitBuckets(db: PrismaClient, olderThanMs: number) {
  const cutoff = new Date(Date.now() - olderThanMs);
  const { count } = await db.rateLimitBucket.deleteMany({ where: { windowStart: { lt: cutoff } } });
  return count;
}
