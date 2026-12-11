import { createHash, timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getDemoConfig } from '@/lib/demo-config';
import { cleanupExpiredDemos } from '@/lib/demo';
import { pruneRateLimitBuckets } from '@/lib/rate-limit-postgres';

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest();

/** Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`. */
function isAuthorized(request: NextRequest): boolean | 'not_configured' {
  const secret = process.env.CRON_SECRET;
  if (!secret) return 'not_configured';
  const header = request.headers.get('authorization') ?? '';
  return timingSafeEqual(sha256(header), sha256(`Bearer ${secret}`));
}

/** Daily: deletes demo workspaces older than 24h and stale rate-limit counters. */
export async function GET(request: NextRequest) {
  const authorized = isAuthorized(request);
  if (authorized === 'not_configured') {
    console.error('Demo cleanup is disabled: CRON_SECRET is not set.');
    return NextResponse.json({ error: 'Cron is not configured' }, { status: 503 });
  }
  if (!authorized) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { ttlMs, ipWindowMs } = getDemoConfig();
    const deletedDemos = await cleanupExpiredDemos(prisma, ttlMs);
    const prunedBuckets = await pruneRateLimitBuckets(prisma, ipWindowMs);
    return NextResponse.json({ success: true, deletedDemos, prunedBuckets });
  } catch (error) {
    console.error('Demo cleanup failed:', error);
    return NextResponse.json({ error: 'Cleanup failed' }, { status: 500 });
  }
}
