import type { PrismaClient } from '@prisma/client';
import { getLayout } from '@/lib/workspace-data';

/**
 * An account's events are workspaces it is a member of. Every function here
 * takes the userId from the session; callers never pass ids from a request
 * without checking membership first (see requireEventAccess).
 */

export interface EventSummary {
  id: string;
  name: string;
  eventDate: string | null;
  guests: number;
  seated: number;
  tables: number;
  updatedAt: string;
}

const toDay = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : null);
/** Dates are days without a time zone; store them at UTC midnight. */
export const fromDay = (day: string | null | undefined) =>
  day === undefined ? undefined : day === null ? null : new Date(`${day}T00:00:00.000Z`);

export async function listEvents(db: PrismaClient, userId: string): Promise<EventSummary[]> {
  const workspaces = await db.workspace.findMany({
    where: { isDemo: false, members: { some: { userId } } },
    orderBy: [{ updatedAt: 'desc' }],
    select: {
      id: true,
      name: true,
      eventDate: true,
      updatedAt: true,
      _count: { select: { guests: true, tables: true } },
    },
  });
  const seated = await db.guest.groupBy({
    by: ['workspaceId'],
    where: { workspaceId: { in: workspaces.map((w) => w.id) }, tableId: { not: null } },
    _count: { _all: true },
  });
  const seatedBy = new Map(seated.map((row) => [row.workspaceId, row._count._all]));

  return workspaces.map((w) => ({
    id: w.id,
    name: w.name,
    eventDate: toDay(w.eventDate),
    guests: w._count.guests,
    seated: seatedBy.get(w.id) ?? 0,
    tables: w._count.tables,
    updatedAt: w.updatedAt.toISOString(),
  }));
}

export async function getEvent(db: PrismaClient, workspaceId: string) {
  const event = await db.workspace.findUniqueOrThrow({
    where: { id: workspaceId },
    select: { id: true, name: true, eventDate: true },
  });
  return { ...event, eventDate: toDay(event.eventDate) };
}

export type CreateEventResult = { ok: true; id: string } | { ok: false; reason: 'limit_reached' };

/** Creates an empty event owned by the user, unless they already have `maxEvents`. */
export async function createEvent(
  db: PrismaClient,
  userId: string,
  input: { name: string; eventDate?: string | null },
  maxEvents: number
): Promise<CreateEventResult> {
  return db.$transaction(async (tx) => {
    // Serialize concurrent creates by the same user so the limit holds.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`events:${userId}`}))`;
    const owned = await tx.workspaceMember.count({ where: { userId, workspace: { isDemo: false } } });
    if (owned >= maxEvents) return { ok: false, reason: 'limit_reached' } as const;

    const workspace = await tx.workspace.create({
      data: {
        name: input.name,
        eventDate: fromDay(input.eventDate),
        isDemo: false,
        members: { create: { userId, role: 'OWNER' } },
      },
      select: { id: true },
    });
    return { ok: true, id: workspace.id } as const;
  });
}

export async function updateEvent(
  db: PrismaClient,
  workspaceId: string,
  input: { name?: string; eventDate?: string | null }
) {
  await db.workspace.update({
    where: { id: workspaceId },
    data: { name: input.name, eventDate: fromDay(input.eventDate) },
  });
}

/** Deletes the event and all its tables, guests and groups. */
export async function deleteEvent(db: PrismaClient, workspaceId: string) {
  await db.workspace.delete({ where: { id: workspaceId } });
}

export type ClaimResult = { ok: true; id: string } | { ok: false; reason: 'no_demo' | 'limit_reached' };

/**
 * Turns the visitor's own demo workspace into an event of their account.
 * The demo id comes from the session; once claimed it is no longer a demo,
 * so demo cleanup and recycling leave it alone.
 */
export async function claimDemo(
  db: PrismaClient,
  userId: string,
  demoWorkspaceId: string,
  name: string,
  maxEvents: number
): Promise<ClaimResult> {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`events:${userId}`}))`;
    const owned = await tx.workspaceMember.count({ where: { userId, workspace: { isDemo: false } } });
    if (owned >= maxEvents) return { ok: false, reason: 'limit_reached' } as const;

    // Only a workspace that is still a demo can be claimed, and only once.
    const claimed = await tx.workspace.updateMany({
      where: { id: demoWorkspaceId, isDemo: true },
      data: { isDemo: false, name },
    });
    if (claimed.count === 0) return { ok: false, reason: 'no_demo' } as const;

    await tx.workspaceMember.create({ data: { workspaceId: demoWorkspaceId, userId, role: 'OWNER' } });
    return { ok: true, id: demoWorkspaceId } as const;
  });
}

/** Everything stored for the account, for "Download my data". No password or recovery hashes. */
export async function exportAccount(db: PrismaClient, userId: string) {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true, createdAt: true },
  });
  const events = await db.workspace.findMany({
    where: { isDemo: false, members: { some: { userId } } },
    orderBy: { createdAt: 'asc' },
    select: { id: true, name: true, eventDate: true, createdAt: true, updatedAt: true },
  });
  return {
    exportedAt: new Date().toISOString(),
    account: { email: user.email, createdAt: user.createdAt.toISOString() },
    events: await Promise.all(
      events.map(async (event) => {
        const layout = await getLayout(db, event.id);
        return {
          name: event.name,
          eventDate: toDay(event.eventDate),
          createdAt: event.createdAt.toISOString(),
          updatedAt: event.updatedAt.toISOString(),
          groups: layout.groups.map(({ id, name, color }) => ({ id, name, color })),
          tables: layout.tables.map(({ id, name, type, seats, x, y, rotation }) => ({ id, name, type, seats, x, y, rotation })),
          guests: layout.guests.map(({ id, name, tableId, seatIndex, groupId }) => ({ id, name, tableId, seatIndex, groupId })),
        };
      })
    ),
  };
}

/**
 * Deletes the account and every event it is the only owner of. Events shared
 * with another owner (possible once sharing exists) are kept for them.
 */
export async function deleteAccount(db: PrismaClient, userId: string) {
  await db.$transaction(async (tx) => {
    const owned = await tx.workspaceMember.findMany({
      where: { userId, role: 'OWNER' },
      select: { workspaceId: true },
    });
    const ids = owned.map((m) => m.workspaceId);
    const shared = await tx.workspaceMember.findMany({
      where: { workspaceId: { in: ids }, userId: { not: userId }, role: 'OWNER' },
      select: { workspaceId: true },
    });
    const keep = new Set(shared.map((m) => m.workspaceId));
    await tx.workspace.deleteMany({ where: { id: { in: ids.filter((id) => !keep.has(id)) } } });
    await tx.user.delete({ where: { id: userId } });
  });
}
