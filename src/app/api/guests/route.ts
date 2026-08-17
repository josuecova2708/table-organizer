import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const guests = await prisma.guest.findMany({
      include: { group: true, table: true },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });
    return NextResponse.json(guests);
  } catch (error) {
    return NextResponse.json({ error: 'Error fetching guests' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const data = await request.json();

    // Bulk creation support with order preservation
    if (data.names && Array.isArray(data.names)) {
      const names = data.names
        .map((n: string) => n.trim())
        .filter((n: string) => n.length > 0);

      const maxOrderResult = await prisma.guest.aggregate({
        _max: { order: true },
      });
      const startOrder = (maxOrderResult._max.order ?? -1) + 1;

      const created = await prisma.guest.createManyAndReturn({
        data: names.map((name: string, i: number) => ({
          name,
          order: startOrder + i,
          groupId: data.groupId || null,
        })),
      });
      return NextResponse.json(created);
    }

    // Single creation
    if (!data.name || !data.name.trim()) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const maxOrderResult = await prisma.guest.aggregate({
      _max: { order: true },
    });
    const nextOrder = (maxOrderResult._max.order ?? -1) + 1;

    const guest = await prisma.guest.create({
      data: {
        name: data.name.trim(),
        order: nextOrder,
        groupId: data.groupId || null,
        tableId: data.tableId || null,
        seatIndex: data.seatIndex ?? null,
      },
      include: { group: true },
    });
    return NextResponse.json(guest);
  } catch (error) {
    return NextResponse.json({ error: 'Error creating guest(s)' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const data = await request.json();
    const { id, ...updates } = data;
    const guest = await prisma.guest.update({
      where: { id },
      data: updates,
      include: { group: true },
    });
    return NextResponse.json(guest);
  } catch (error) {
    return NextResponse.json({ error: 'Error updating guest' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

    await prisma.guest.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Error deleting guest' }, { status: 500 });
  }
}
