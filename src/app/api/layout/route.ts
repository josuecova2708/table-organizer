import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/auth';
import { layoutSchema, parseJsonBody } from '@/lib/validation';

export async function GET() {
  const auth = await requireSession();
  if (auth.response) return auth.response;

  try {
    const [tables, guests, groups] = await Promise.all([
      prisma.table.findMany({
        include: { guests: { include: { group: true } } },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.guest.findMany({
        include: { group: true },
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      }),
      prisma.group.findMany({ orderBy: { name: 'asc' } }),
    ]);

    return NextResponse.json({ tables, guests, groups });
  } catch (error) {
    console.error('Error fetching layout:', error);
    return NextResponse.json({ error: 'Could not load the layout' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireSession();
  if (auth.response) return auth.response;

  const body = await parseJsonBody(request, layoutSchema);
  if (body.issues) {
    return NextResponse.json({ error: 'Invalid layout', issues: body.issues }, { status: 400 });
  }
  const { tables, guests, groups } = body.data;

  try {
    await prisma.$transaction(
      async (tx) => {
        // 1. Sync groups
        const currentGroups = await tx.group.findMany({ select: { id: true } });
        const incomingGroupIds = new Set(groups.map((g) => g.id));
        const groupsToDelete = currentGroups
          .filter((g) => !incomingGroupIds.has(g.id))
          .map((g) => g.id);

        if (groupsToDelete.length > 0) {
          await tx.guest.updateMany({
            where: { groupId: { in: groupsToDelete } },
            data: { groupId: null },
          });
          await tx.group.deleteMany({ where: { id: { in: groupsToDelete } } });
        }

        for (const group of groups) {
          await tx.group.upsert({
            where: { id: group.id },
            update: { name: group.name, color: group.color },
            create: { id: group.id, name: group.name, color: group.color },
          });
        }

        // 2. Sync tables
        const currentTables = await tx.table.findMany({ select: { id: true } });
        const incomingTableIds = new Set(tables.map((t) => t.id));
        const tablesToDelete = currentTables
          .filter((t) => !incomingTableIds.has(t.id))
          .map((t) => t.id);

        if (tablesToDelete.length > 0) {
          await tx.guest.updateMany({
            where: { tableId: { in: tablesToDelete } },
            data: { tableId: null, seatIndex: null },
          });
          await tx.table.deleteMany({ where: { id: { in: tablesToDelete } } });
        }

        for (const table of tables) {
          const fields = {
            name: table.name,
            type: table.type,
            seats: table.seats,
            x: table.x,
            y: table.y,
            rotation: table.rotation ?? 0,
          };
          await tx.table.upsert({
            where: { id: table.id },
            update: fields,
            create: { id: table.id, ...fields },
          });
        }

        // 3. Replace guests in one bulk insert
        await tx.guest.deleteMany();

        if (guests.length > 0) {
          await tx.guest.createMany({
            data: guests.map((guest, i) => {
              const hasTable = Boolean(guest.tableId && incomingTableIds.has(guest.tableId));
              return {
                id: guest.id,
                name: guest.name,
                order: guest.order ?? i,
                tableId: hasTable ? guest.tableId : null,
                seatIndex: hasTable ? (guest.seatIndex ?? null) : null,
                groupId:
                  guest.groupId && incomingGroupIds.has(guest.groupId) ? guest.groupId : null,
              };
            }),
          });
        }
      },
      { maxWait: 10000, timeout: 20000 }
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error saving layout:', error);
    return NextResponse.json({ error: 'Could not save the layout' }, { status: 500 });
  }
}
