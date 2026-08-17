import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { TableData, GuestData, GroupData } from '@/types';

export async function GET() {
  try {
    const [tables, guests, groups] = await Promise.all([
      prisma.table.findMany({
        include: {
          guests: {
            include: {
              group: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.guest.findMany({
        include: {
          group: true,
        },
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      }),
      prisma.group.findMany({
        orderBy: { name: 'asc' },
      }),
    ]);

    return NextResponse.json({ tables, guests, groups });
  } catch (error: any) {
    console.error('Error fetching layout:', error);
    return NextResponse.json({ error: error?.message || 'Error loading layout' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { tables = [], guests = [], groups = [] } = body as {
      tables: TableData[];
      guests: GuestData[];
      groups: GroupData[];
    };

    // Fast atomic transaction using bulk operations
    await prisma.$transaction(
      async (tx) => {
        // 1. Sync Groups
        const currentGroups = await tx.group.findMany({ select: { id: true } });
        const incomingGroupIds = new Set(groups.map((g) => g.id));
        const groupsToDelete = currentGroups.filter((g) => !incomingGroupIds.has(g.id)).map((g) => g.id);

        if (groupsToDelete.length > 0) {
          await tx.guest.updateMany({
            where: { groupId: { in: groupsToDelete } },
            data: { groupId: null },
          });
          await tx.group.deleteMany({
            where: { id: { in: groupsToDelete } },
          });
        }

        for (const group of groups) {
          await tx.group.upsert({
            where: { id: group.id },
            update: { name: group.name, color: group.color },
            create: { id: group.id, name: group.name, color: group.color },
          });
        }

        // 2. Sync Tables
        const currentTables = await tx.table.findMany({ select: { id: true } });
        const incomingTableIds = new Set(tables.map((t) => t.id));
        const tablesToDelete = currentTables.filter((t) => !incomingTableIds.has(t.id)).map((t) => t.id);

        if (tablesToDelete.length > 0) {
          await tx.guest.updateMany({
            where: { tableId: { in: tablesToDelete } },
            data: { tableId: null, seatIndex: null },
          });
          await tx.table.deleteMany({
            where: { id: { in: tablesToDelete } },
          });
        }

        for (const table of tables) {
          await tx.table.upsert({
            where: { id: table.id },
            update: {
              name: table.name,
              type: table.type,
              seats: table.seats,
              x: table.x,
              y: table.y,
              rotation: table.rotation ?? 0,
            },
            create: {
              id: table.id,
              name: table.name,
              type: table.type,
              seats: table.seats,
              x: table.x,
              y: table.y,
              rotation: table.rotation ?? 0,
            },
          });
        }

        // 3. Ultra-fast batch sync of guests (1 single SQL query instead of 120+ queries)
        const validGroupIds = new Set(groups.map((g) => g.id));
        const validTableIds = new Set(tables.map((t) => t.id));

        // Delete previous guest entries
        await tx.guest.deleteMany();

        // Single bulk insert of all guests
        if (guests.length > 0) {
          await tx.guest.createMany({
            data: guests.map((guest, i) => ({
              id: guest.id,
              name: guest.name.trim(),
              order: typeof guest.order === 'number' ? guest.order : i,
              tableId: guest.tableId && validTableIds.has(guest.tableId) ? guest.tableId : null,
              seatIndex:
                guest.tableId && validTableIds.has(guest.tableId) && typeof guest.seatIndex === 'number'
                  ? guest.seatIndex
                  : null,
              groupId: guest.groupId && validGroupIds.has(guest.groupId) ? guest.groupId : null,
            })),
          });
        }
      },
      {
        maxWait: 10000,
        timeout: 20000,
      }
    );

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error saving layout:', error);
    return NextResponse.json(
      { error: error?.message || 'Error al guardar en la base de datos' },
      { status: 500 }
    );
  }
}
