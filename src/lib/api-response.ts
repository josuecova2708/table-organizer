import { NextResponse } from 'next/server';
import type { RateLimiter } from '@/lib/rate-limit';
import type { ValidationIssue } from '@/lib/validation';

/** Responses that carry secrets (recovery codes) or account state must never be cached. */
export const NO_STORE = { 'Cache-Control': 'no-store' } as const;

export function invalidRequest(issues: ValidationIssue[]) {
  return NextResponse.json({ success: false, error: 'Invalid request', issues }, { status: 400 });
}

export function tooManyAttempts(retryAfterSec: number) {
  return NextResponse.json(
    { success: false, error: 'Too many attempts. Please try again later.' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSec) } }
  );
}

/** Checks several (limiter, key) pairs; returns a 429 for the first one that is exhausted. */
export async function checkLimits(checks: [RateLimiter, string][]): Promise<NextResponse | null> {
  for (const [limiter, key] of checks) {
    const status = await limiter.check(key);
    if (!status.allowed) return tooManyAttempts(status.retryAfterSec);
  }
  return null;
}

export async function hitAll(checks: [RateLimiter, string][]): Promise<void> {
  await Promise.all(checks.map(([limiter, key]) => limiter.hit(key)));
}
