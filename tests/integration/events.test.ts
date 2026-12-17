import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { as, json, request, resetVisitors } from './helpers';

vi.mock('next/headers', async () => {
  const helpers = await import('./helpers');
  return { cookies: async () => helpers.cookieStore() };
});

const { prisma } = await import('@/lib/prisma');
const { cleanupExpiredDemos } = await import('@/lib/demo');
const signupRoute = await import('@/app/api/auth/signup/route');
const demoRoute = await import('@/app/api/demo/route');
const demoLayoutRoute = await import('@/app/api/layout/route');
const eventsRoute = await import('@/app/api/events/route');
const eventRoute = await import('@/app/api/events/[id]/route');
const eventLayoutRoute = await import('@/app/api/events/[id]/layout/route');
const claimRoute = await import('@/app/api/events/claim-demo/route');
const accountRoute = await import('@/app/api/account/route');

const PASSWORD = 'a-long-test-password';
let ipCounter = 0;
/** Each sign up from its own IP, so the per-IP sign-up limit never interferes. */
const signup = async (email: string) =>
  json(await signupRoute.POST(request('/api/auth/signup', { method: 'POST', ip: `198.51.100.${++ipCounter}`, body: { email, password: PASSWORD } })));
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

const createEvent = async (name: string) =>
  json(await eventsRoute.POST(request('/api/events', { method: 'POST', body: { name, eventDate: '2027-06-12' } })));
const listEvents = async () => json(await eventsRoute.GET());
const getEventLayout = async (id: string) => json(await eventLayoutRoute.GET(request(`/api/events/${id}/layout`), ctx(id)));
const saveEventLayout = async (id: string, body: unknown) =>
  json(await eventLayoutRoute.POST(request(`/api/events/${id}/layout`, { method: 'POST', body }), ctx(id)));
const renameEvent = async (id: string, name: string) =>
  json(await eventRoute.PATCH(request(`/api/events/${id}`, { method: 'PATCH', body: { name } }), ctx(id)));
const deleteEvent = async (id: string) => json(await eventRoute.DELETE(request(`/api/events/${id}`, { method: 'DELETE' }), ctx(id)));
const claim = async () => json(await claimRoute.POST(request('/api/events/claim-demo', { method: 'POST', body: {} })));

const layout = {
  groups: [{ id: 'g1', name: 'Family', color: '#3B82F6' }],
  tables: [{ id: 't1', name: 'Table 1', type: 'ROUND', seats: 8, x: 100, y: 100 }],
  guests: [
    { id: 'p1', name: 'Alex Morgan', tableId: 't1', seatIndex: 0, groupId: 'g1' },
    { id: 'p2', name: 'Jamie Lee', tableId: null, seatIndex: null, groupId: null },
  ],
};

beforeEach(async () => {
  resetVisitors();
  await prisma.$executeRawUnsafe('TRUNCATE "Workspace", "User", "RateLimitBucket" CASCADE');
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('events', () => {
  it('a user creates, fills, lists, renames and deletes their own events', async () => {
    await as('ana', async () => {
      await signup('ana@example.com');
      const created = await createEvent('Ana & Luis wedding');
      expect(created.status).toBe(201);
      const id = created.body.id as string;

      expect((await saveEventLayout(id, layout)).status).toBe(200);
      const loaded = await getEventLayout(id);
      expect(loaded.body).toMatchObject({ mode: 'account', event: { name: 'Ana & Luis wedding', eventDate: '2027-06-12' } });
      expect(loaded.body.guests).toHaveLength(2);

      expect((await listEvents()).body.events).toEqual([
        expect.objectContaining({ id, name: 'Ana & Luis wedding', guests: 2, seated: 1, tables: 1 }),
      ]);

      expect((await renameEvent(id, 'Renamed')).status).toBe(200);
      expect((await listEvents()).body.events[0].name).toBe('Renamed');
      expect((await deleteEvent(id)).status).toBe(200);
      expect((await listEvents()).body.events).toEqual([]);
    });
    expect(await prisma.guest.count()).toBe(0);
  });

  it('another user gets 404 for every action on an event that is not theirs', async () => {
    const id = await as('ana', async () => {
      await signup('ana@example.com');
      const eventId = (await createEvent('Ana private')).body.id as string;
      await saveEventLayout(eventId, layout);
      return eventId;
    });

    await as('bob', async () => {
      await signup('bob@example.com');
      expect((await getEventLayout(id)).status).toBe(404);
      expect((await saveEventLayout(id, { tables: [], guests: [], groups: [] })).status).toBe(404);
      expect((await renameEvent(id, 'Hijacked')).status).toBe(404);
      expect((await deleteEvent(id)).status).toBe(404);
      expect((await listEvents()).body.events).toEqual([]);
      // An id that does not exist looks exactly the same
      expect(await getEventLayout('does-not-exist')).toEqual(await getEventLayout(id));
    });

    await as('anonymous', async () => {
      expect((await getEventLayout(id)).status).toBe(401);
    });

    const event = await prisma.workspace.findUniqueOrThrow({ where: { id }, include: { guests: true } });
    expect(event.name).toBe('Ana private');
    expect(event.guests).toHaveLength(2);
  });

  it('an event is not reachable through the demo endpoints', async () => {
    await as('ana', async () => {
      await signup('ana@example.com');
      await createEvent('Mine');
      expect((await json(await demoLayoutRoute.GET())).status).toBe(401);
    });
  });

  it('enforces the per-user event limit (ACCOUNT_MAX_EVENTS=3)', async () => {
    await as('ana', async () => {
      await signup('ana@example.com');
      for (let i = 1; i <= 3; i++) expect((await createEvent(`Event ${i}`)).status).toBe(201);
      expect(await createEvent('One too many')).toEqual({ status: 409, body: { success: false, error: 'event_limit' } });
    });
  });
});

describe('saving the demo into an account', () => {
  it('turns the visitor’s own demo into an event that demo cleanup leaves alone', async () => {
    const id = await as('visitor', async () => {
      await demoRoute.POST(request('/api/demo', { method: 'POST', ip: '192.0.2.60' }));
      await signup('new@example.com');
      const claimed = await claim();
      expect(claimed.status).toBe(200);

      // The demo is gone from the session; the event has the sample guests
      expect((await json(await demoLayoutRoute.GET())).status).toBe(401);
      const eventLayout = await getEventLayout(claimed.body.id);
      expect(eventLayout.body.guests).toHaveLength(40);
      // Claiming again does nothing
      expect((await claim()).status).toBe(404);
      return claimed.body.id as string;
    });

    expect(await cleanupExpiredDemos(prisma, 0)).toBe(0);
    expect(await prisma.workspace.findUnique({ where: { id } })).toMatchObject({ isDemo: false });
  });

  it('a user without a demo in their own session cannot claim anyone else’s', async () => {
    await as('visitor', () => demoRoute.POST(request('/api/demo', { method: 'POST', ip: '192.0.2.61' })));
    await as('thief', async () => {
      await signup('thief@example.com');
      expect((await claim()).status).toBe(404);
    });
    expect(await prisma.workspace.count({ where: { isDemo: true } })).toBe(1);
  });
});

describe('account data', () => {
  it('exports the user’s events without any secret', async () => {
    await as('ana', async () => {
      await signup('ana@example.com');
      const id = (await createEvent('Export me')).body.id as string;
      await saveEventLayout(id, layout);

      const res = await accountRoute.GET();
      const text = await res.text();
      expect(res.headers.get('content-disposition')).toContain('attachment');
      expect(text).not.toMatch(/scrypt|passwordHash|recoveryCode/);
      const data = JSON.parse(text);
      expect(data.account.email).toBe('ana@example.com');
      expect(data.events[0]).toMatchObject({ name: 'Export me', eventDate: '2027-06-12' });
      expect(data.events[0].guests).toHaveLength(2);
    });
  });

  it('deleting the account needs the password and removes only its own events', async () => {
    await as('bob', async () => {
      await signup('bob@example.com');
      await createEvent('Bob keeps this');
    });
    await as('ana', async () => {
      await signup('ana@example.com');
      const id = (await createEvent('Ana event')).body.id as string;
      await saveEventLayout(id, layout);

      const del = (password: string) =>
        accountRoute.DELETE(request('/api/account', { method: 'DELETE', body: { password } }));
      expect((await del('wrong-password')).status).toBe(401);
      expect((await del(PASSWORD)).status).toBe(200);
      expect((await listEvents()).status).toBe(401);
    });

    expect(await prisma.user.findMany({ select: { email: true } })).toEqual([{ email: 'bob@example.com' }]);
    expect((await prisma.workspace.findMany({ select: { name: true } })).map((w) => w.name)).toEqual(['Bob keeps this']);
    expect(await prisma.guest.count()).toBe(0);
  });
});
