import { prisma } from '@/lib/prisma';
import { getDemoConfig } from '@/lib/demo-config';
import type { RateLimitConfig } from '@/lib/rate-limit';
import { createPostgresRateLimiter } from '@/lib/rate-limit-postgres';

const MINUTE = 60 * 1000;

/** Failed sign-ins (and recovery attempts) per client IP: generous, since networks are shared. */
export const AUTH_IP_RATE_LIMIT: RateLimitConfig = { limit: 20, windowMs: 15 * MINUTE };
/** Failed sign-ins (and recovery attempts) per account email: stops guessing one account's password. */
export const AUTH_EMAIL_RATE_LIMIT: RateLimitConfig = { limit: 5, windowMs: 15 * MINUTE };
/** New accounts per client IP. */
export const SIGNUP_RATE_LIMIT: RateLimitConfig = { limit: 5, windowMs: 60 * MINUTE };

export const authIpLimiter = createPostgresRateLimiter(prisma, AUTH_IP_RATE_LIMIT);
export const authEmailLimiter = createPostgresRateLimiter(prisma, AUTH_EMAIL_RATE_LIMIT);
export const signupLimiter = createPostgresRateLimiter(prisma, SIGNUP_RATE_LIMIT);

/** New demo workspaces per client IP (DEMO_MAX_PER_IP per 24h). */
export const demoLimiter = createPostgresRateLimiter(prisma, {
  limit: getDemoConfig().maxPerIp,
  windowMs: getDemoConfig().ipWindowMs,
});
