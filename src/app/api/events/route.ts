import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { createEvent, listEvents } from '@/lib/events';
import { eventSchema, getAccountLimits, parseJsonBody } from '@/lib/validation';
import { invalidRequest, NO_STORE } from '@/lib/api-response';

/** The signed-in user's events, most recently edited first. */
export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;

  try {
    const events = await listEvents(prisma, auth.context.user.id);
    return NextResponse.json(
      { events, maxEvents: getAccountLimits().events, email: auth.context.user.email },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error('Error listing events:', error);
    return NextResponse.json({ error: 'Could not load your events' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const body = await parseJsonBody(request, eventSchema);
  if (body.issues) return invalidRequest(body.issues);

  try {
    const result = await createEvent(prisma, auth.context.user.id, body.data, getAccountLimits().events);
    if (!result.ok) {
      return NextResponse.json({ success: false, error: 'event_limit' }, { status: 409 });
    }
    return NextResponse.json({ success: true, id: result.id }, { status: 201 });
  } catch (error) {
    console.error('Error creating event:', error);
    return NextResponse.json({ success: false, error: 'Could not create the event' }, { status: 500 });
  }
}
