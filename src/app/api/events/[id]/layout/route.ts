import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireEventAccess } from '@/lib/auth';
import { getEvent } from '@/lib/events';
import { layoutSchemaFor, parseJsonBody } from '@/lib/validation';
import { getLayout, saveLayout } from '@/lib/workspace-data';

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Context) {
  const auth = await requireEventAccess((await params).id);
  if (auth.response) return auth.response;
  const { workspaceId } = auth.context;

  try {
    const [event, layout] = await Promise.all([getEvent(prisma, workspaceId), getLayout(prisma, workspaceId)]);
    return NextResponse.json({ ...layout, mode: 'account', event });
  } catch (error) {
    console.error('Error fetching layout:', error);
    return NextResponse.json({ error: 'Could not load the layout' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: Context) {
  const auth = await requireEventAccess((await params).id);
  if (auth.response) return auth.response;

  const body = await parseJsonBody(request, layoutSchemaFor('account'));
  if (body.issues) {
    return NextResponse.json({ error: 'Invalid layout', issues: body.issues }, { status: 400 });
  }

  try {
    await saveLayout(prisma, auth.context.workspaceId, body.data);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error saving layout:', error);
    return NextResponse.json({ error: 'Could not save the layout' }, { status: 500 });
  }
}
