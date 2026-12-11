import { prisma } from '@/lib/prisma';
import { getDemoConfig } from '@/lib/demo-config';
import type { RateLimitConfig } from '@/lib/rate-limit';
import { createPostgresRateLimiter } from '@/lib/rate-limit-postgres';

/** 5 failed login attempts per IP per 15 minutes. */
export const LOGIN_RATE_LIMIT: RateLimitConfig = { limit: 5, windowMs: 15 * 60 * 1000 };

export const loginLimiter = createPostgresRateLimiter(prisma, LOGIN_RATE_LIMIT);

/** New demo workspaces per client IP (DEMO_MAX_PER_IP per 24h). */
export const demoLimiter = createPostgresRateLimiter(prisma, {
  limit: getDemoConfig().maxPerIp,
  windowMs: getDemoConfig().ipWindowMs,
});
