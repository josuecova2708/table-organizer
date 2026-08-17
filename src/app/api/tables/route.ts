import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const tables = await prisma.table.findMany({
      include: { guests: { include: { group: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return NextResponse.json(tables);
  } catch (error) {
    return NextResponse.json({ error: 'Error fetching tables' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const data = await request.json();
    const table = await prisma.table.create({
      data: {
        name: data.name || 'Mesa',
        type: data.type || 'ROUND',
        seats: data.seats || 10,
        x: data.x || 400,
        y: data.y || 300,
        rotation: data.rotation || 0,
      },
    });
    return NextResponse.json(table);
  } catch (error) {
    return NextResponse.json({ error: 'Error creating table' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const data = await request.json();
    const { id, ...updates } = data;
    const table = await prisma.table.update({
      where: { id },
      data: updates,
    });
    return NextResponse.json(table);
  } catch (error) {
    return NextResponse.json({ error: 'Error updating table' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

    // Unassign guests
    await prisma.guest.updateMany({
      where: { tableId: id },
      data: { tableId: null, seatIndex: null },
    });

    await prisma.table.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Error deleting table' }, { status: 500 });
  }
}
