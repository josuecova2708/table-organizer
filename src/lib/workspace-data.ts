import type { PrismaClient } from '@prisma/client';
import type { LayoutInput } from '@/lib/validation';

/**
 * The only module that reads or writes planner data. Every query is filtered by
 * the workspaceId passed in, which callers must take from the session, never
 * from the request.
 */

export async function getLayout(db: PrismaClient, workspaceId: string) {
  const [tables, guests, groups] = await Promise.all([
    db.table.findMany({
      where: { workspaceId },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    }),
    db.guest.findMany({
      where: { workspaceId },
      include: { group: true },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    }),
    db.group.findMany({ where: { workspaceId }, orderBy: { name: 'asc' } }),
  ]);
  return { tables, guests, groups };
}

/**
 * Replaces the workspace's layout with the validated input, atomically.
 * Rows are keyed by (workspaceId, id), so ids sent by the client only ever
 * address this workspace. References to tables or groups missing from the
 * payload are dropped, as before.
 */
export async function saveLayout(db: PrismaClient, workspaceId: string, input: LayoutInput) {
  const tableIds = new Set(input.tables.map((t) => t.id));
  const groupIds = new Set(input.groups.map((g) => g.id));

  await db.$transaction(
    async (tx) => {
      // Marks the event as recently edited (lists are sorted by it).
      await tx.workspace.update({ where: { id: workspaceId }, data: { updatedAt: new Date() } });
      // Guests first: their composite foreign keys to tables/groups are NO ACTION.
      await tx.guest.deleteMany({ where: { workspaceId } });
      await tx.table.deleteMany({ where: { workspaceId } });
      await tx.group.deleteMany({ where: { workspaceId } });

      if (input.groups.length > 0) {
        await tx.group.createMany({
          data: input.groups.map((g) => ({ workspaceId, id: g.id, name: g.name, color: g.color })),
        });
      }

      if (input.tables.length > 0) {
        await tx.table.createMany({
          data: input.tables.map((t, order) => ({
            workspaceId,
            id: t.id,
            name: t.name,
            type: t.type,
            seats: t.seats,
            x: t.x,
            y: t.y,
            rotation: t.rotation ?? 0,
            order,
          })),
        });
      }

      if (input.guests.length > 0) {
        await tx.guest.createMany({
          data: input.guests.map((guest, i) => {
            const tableId = guest.tableId && tableIds.has(guest.tableId) ? guest.tableId : null;
            return {
              workspaceId,
              id: guest.id,
              name: guest.name,
              order: guest.order ?? i,
              tableId,
              seatIndex: tableId ? (guest.seatIndex ?? null) : null,
              groupId: guest.groupId && groupIds.has(guest.groupId) ? guest.groupId : null,
            };
          }),
        });
      }

      await tx.workspace.update({ where: { id: workspaceId }, data: { updatedAt: new Date() } });
    },
    { maxWait: 10000, timeout: 20000 }
  );
}
