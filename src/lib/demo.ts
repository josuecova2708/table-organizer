import type { PrismaClient } from '@prisma/client';
import type { DemoConfig } from '@/lib/demo-config';
import type { RateLimiter } from '@/lib/rate-limit';
import { seedDemoWorkspace } from '@/lib/demo-seed';

/** Deletes demo workspaces older than the TTL (their rows cascade). */
export async function cleanupExpiredDemos(db: PrismaClient, ttlMs: number): Promise<number> {
  const cutoff = new Date(Date.now() - ttlMs);
  const { count } = await db.workspace.deleteMany({
    where: { isDemo: true, createdAt: { lt: cutoff } },
  });
  return count;
}

/** Deletes the oldest demos so that one more fits under `maxActive`. */
async function recycleOldestDemos(db: PrismaClient, maxActive: number): Promise<number> {
  const active = await db.workspace.count({ where: { isDemo: true } });
  const excess = active - maxActive + 1;
  if (excess <= 0) return 0;

  const oldest = await db.workspace.findMany({
    where: { isDemo: true },
    orderBy: { createdAt: 'asc' },
    take: excess,
    select: { id: true },
  });
  const { count } = await db.workspace.deleteMany({
    where: { id: { in: oldest.map((w) => w.id) }, isDemo: true },
  });
  return count;
}

export type CreateDemoResult =
  | { ok: true; workspaceId: string }
  | { ok: false; reason: 'rate_limited'; retryAfterSec: number };

/**
 * Creates a seeded demo workspace for a visitor, enforcing the per-IP limit and
 * the global cap. Ids are never reused: a recycled visitor's session points to a
 * deleted workspace and gets `demo_expired`.
 */
export async function createDemoWorkspace(
  db: PrismaClient,
  { ip, config, limiter }: { ip: string; config: DemoConfig; limiter: RateLimiter }
): Promise<CreateDemoResult> {
  const key = `demo:${ip}`;
  const status = await limiter.check(key);
  if (!status.allowed) return { ok: false, reason: 'rate_limited', retryAfterSec: status.retryAfterSec };

  await cleanupExpiredDemos(db, config.ttlMs);
  await recycleOldestDemos(db, config.maxActive);

  const workspace = await db.$transaction(
    async (tx) => {
      const created = await tx.workspace.create({ data: { name: 'Demo workspace', isDemo: true } });
      await seedDemoWorkspace(tx, created.id);
      return created;
    },
    { maxWait: 10000, timeout: 20000 }
  );

  await limiter.hit(key);
  return { ok: true, workspaceId: workspace.id };
}

/** Restores a demo workspace to the sample data. Refuses non-demo workspaces. */
export async function resetDemoWorkspace(db: PrismaClient, workspaceId: string): Promise<boolean> {
  return db.$transaction(
    async (tx) => {
      const workspace = await tx.workspace.findUnique({ where: { id: workspaceId } });
      if (!workspace?.isDemo) return false;
      await seedDemoWorkspace(tx, workspaceId);
      await tx.workspace.update({ where: { id: workspaceId }, data: { updatedAt: new Date() } });
      return true;
    },
    { maxWait: 10000, timeout: 20000 }
  );
}
