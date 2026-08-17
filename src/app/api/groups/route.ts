import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const groups = await prisma.group.findMany({
      orderBy: { name: 'asc' },
    });
    return NextResponse.json(groups);
  } catch (error) {
    return NextResponse.json({ error: 'Error fetching groups' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const data = await request.json();
    if (!data.name || !data.name.trim()) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const group = await prisma.group.create({
      data: {
        name: data.name.trim(),
        color: data.color || '#3B82F6',
      },
    });
    return NextResponse.json(group);
  } catch (error) {
    return NextResponse.json({ error: 'Error creating group' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

    await prisma.guest.updateMany({
      where: { groupId: id },
      data: { groupId: null },
    });

    await prisma.group.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Error deleting group' }, { status: 500 });
  }
}
