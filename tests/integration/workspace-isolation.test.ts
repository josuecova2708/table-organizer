import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { as, json, request, resetVisitors } from './helpers';

vi.mock('next/headers', async () => {
  const helpers = await import('./helpers');
  return { cookies: async () => helpers.cookieStore() };
});

const { prisma } = await import('@/lib/prisma');
const layoutRoute = await import('@/app/api/layout/route');
const demoRoute = await import('@/app/api/demo/route');
const resetRoute = await import('@/app/api/demo/reset/route');
const signupRoute = await import('@/app/api/auth/signup/route');
const cronRoute = await import('@/app/api/cron/cleanup-demos/route');

const startDemo = (ip: string) => demoRoute.POST(request('/api/demo', { method: 'POST', ip }));
const getLayout = async () => json(await layoutRoute.GET());
const saveLayout = async (body: unknown) =>
  json(await layoutRoute.POST(request('/api/layout', { method: 'POST', body })));

/** A layout that reuses the ids every seeded demo workspace has. */
const hijackLayout = {
  groups: [{ id: 'demo-group-bride', name: 'Hijacked', color: '#000000' }],
  tables: [{ id: 'demo-table-1', name: 'Hijacked', type: 'ROUND', seats: 4, x: 0, y: 0 }],
  guests: [{ id: 'demo-guest-1', name: 'HIJACKED', tableId: 'demo-table-1', seatIndex: 0, groupId: 'demo-group-bride' }],
};

beforeEach(async () => {
  resetVisitors();
  await prisma.$executeRawUnsafe('TRUNCATE "Workspace", "User", "RateLimitBucket" CASCADE');
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('workspace isolation', () => {
  it('rejects API calls without a session', async () => {
    await as('anonymous', async () => {
      expect((await getLayout()).status).toBe(401);
      expect((await saveLayout(hijackLayout)).status).toBe(401);
      expect((await json(await resetRoute.POST())).status).toBe(401);
    });
  });

  it('a demo visitor cannot read or change another workspace, even with the same ids', async () => {
    await as('alice', () => startDemo('192.0.2.1'));
    await as('bob', () => startDemo('192.0.2.2'));

    const saved = await as('alice', () => saveLayout(hijackLayout));
    expect(saved.status).toBe(200);

    const alice = await as('alice', getLayout);
    expect(alice.body.guests.map((g: { name: string }) => g.name)).toEqual(['HIJACKED']);

    const bob = await as('bob', getLayout);
    expect(bob.body.mode).toBe('demo');
    expect(bob.body.guests).toHaveLength(40);
    expect(bob.body.guests.some((g: { name: string }) => g.name === 'HIJACKED')).toBe(false);
    expect(bob.body.groups.map((g: { name: string }) => g.name)).toContain("Bride's family");
  });

  it('the database rejects a guest pointing at another workspace’s table', async () => {
    const a = await prisma.workspace.create({ data: { name: 'A', isDemo: true } });
    const b = await prisma.workspace.create({ data: { name: 'B', isDemo: true } });
    await prisma.table.create({ data: { workspaceId: b.id, id: 'shared-table', name: 'B table' } });

    await expect(
      prisma.guest.create({ data: { workspaceId: a.id, id: 'g1', name: 'Intruder', tableId: 'shared-table', seatIndex: 0 } })
    ).rejects.toThrow();
  });

  it('demo reset restores only the caller’s workspace', async () => {
    await as('alice', () => startDemo('192.0.2.1'));
    await as('bob', () => startDemo('192.0.2.2'));
    await as('alice', () => saveLayout(hijackLayout));
    await as('bob', () => saveLayout({ ...hijackLayout, guests: [] }));

    expect((await as('alice', async () => json(await resetRoute.POST()))).status).toBe(200);

    expect((await as('alice', getLayout)).body.guests).toHaveLength(40);
    expect((await as('bob', getLayout)).body.guests).toHaveLength(0);
  });

  it('an account without a demo cannot read or reset anyone’s demo', async () => {
    await as('alice', () => startDemo('192.0.2.1'));

    await as('owner', async () => {
      const signup = await signupRoute.POST(
        request('/api/auth/signup', {
          method: 'POST',
          ip: '192.0.2.50',
          body: { email: 'owner@example.com', password: 'a-long-test-password' },
        })
      );
      expect(signup.status).toBe(201);

      expect((await getLayout()).status).toBe(401);
      expect((await json(await resetRoute.POST())).status).toBe(401);
    });
    expect((await as('alice', getLayout)).body.guests).toHaveLength(40);
  });
});

describe('demo limits and cleanup', () => {
  it('limits new demos per IP (DEMO_MAX_PER_IP=3) but lets a visitor resume theirs', async () => {
    for (const visitor of ['v1', 'v2', 'v3']) {
      expect((await as(visitor, () => startDemo('192.0.2.9'))).status).toBe(200);
    }
    const blocked = await as('v4', () => startDemo('192.0.2.9'));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBeTruthy();

    const resumed = await json(await as('v1', () => startDemo('192.0.2.9')));
    expect(resumed.body).toMatchObject({ success: true, resumed: true });
  });

  it('recycles the oldest demo past DEMO_MAX_ACTIVE=4, and its visitor gets demo_expired', async () => {
    for (let i = 1; i <= 5; i++) {
      await as(`visitor-${i}`, () => startDemo(`192.0.2.${100 + i}`));
    }

    expect(await prisma.workspace.count({ where: { isDemo: true } })).toBe(4);
    expect(await as('visitor-1', getLayout)).toMatchObject({ status: 401, body: { error: 'demo_expired' } });
    expect((await as('visitor-5', getLayout)).status).toBe(200);
  });

  it('the cron endpoint requires the secret and deletes demos older than 24h', async () => {
    await as('old', () => startDemo('192.0.2.20'));
    await as('fresh', () => startDemo('192.0.2.21'));
    const [oldest] = await prisma.workspace.findMany({ where: { isDemo: true }, orderBy: { createdAt: 'asc' } });
    await prisma.workspace.update({
      where: { id: oldest.id },
      data: { createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000) },
    });

    const denied = await cronRoute.GET(request('/api/cron/cleanup-demos', { headers: { authorization: 'Bearer wrong' } }));
    expect(denied.status).toBe(401);

    const ok = await json(
      await cronRoute.GET(
        request('/api/cron/cleanup-demos', { headers: { authorization: 'Bearer integration-test-cron-secret' } })
      )
    );
    expect(ok).toMatchObject({ status: 200, body: { deletedDemos: 1 } });
    expect((await as('old', getLayout)).body.error).toBe('demo_expired');
    expect((await as('fresh', getLayout)).status).toBe(200);
  });
});
