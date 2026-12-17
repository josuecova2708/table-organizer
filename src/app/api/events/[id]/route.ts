import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireEventAccess } from '@/lib/auth';
import { deleteEvent, updateEvent } from '@/lib/events';
import { eventUpdateSchema, parseJsonBody } from '@/lib/validation';
import { invalidRequest } from '@/lib/api-response';

type Context = { params: Promise<{ id: string }> };

/** Renames the event or changes its date. */
export async function PATCH(request: NextRequest, { params }: Context) {
  const auth = await requireEventAccess((await params).id);
  if (auth.response) return auth.response;

  const body = await parseJsonBody(request, eventUpdateSchema);
  if (body.issues) return invalidRequest(body.issues);

  try {
    await updateEvent(prisma, auth.context.workspaceId, body.data);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating event:', error);
    return NextResponse.json({ success: false, error: 'Could not update the event' }, { status: 500 });
  }
}

/** Deletes the event with all its tables, guests and groups. */
export async function DELETE(_request: NextRequest, { params }: Context) {
  const auth = await requireEventAccess((await params).id);
  if (auth.response) return auth.response;

  try {
    await deleteEvent(prisma, auth.context.workspaceId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting event:', error);
    return NextResponse.json({ success: false, error: 'Could not delete the event' }, { status: 500 });
  }
}
