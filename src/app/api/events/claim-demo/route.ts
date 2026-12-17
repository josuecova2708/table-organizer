import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { claimDemo } from '@/lib/events';
import { getAccountLimits, parseJsonBody } from '@/lib/validation';
import { invalidRequest } from '@/lib/api-response';
import { z } from 'zod';

const claimSchema = z.object({ name: z.string().trim().min(1).max(100).optional() });

/**
 * Saves the visitor's demo as an event of their account. Which demo is taken
 * only from this visitor's session cookie, so nobody can claim someone else's.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { session, user } = auth.context;

  const body = await parseJsonBody(request, claimSchema);
  if (body.issues) return invalidRequest(body.issues);

  const demoWorkspaceId = session.demoWorkspaceId;
  if (!demoWorkspaceId) return NextResponse.json({ success: false, error: 'no_demo' }, { status: 404 });

  try {
    const result = await claimDemo(prisma, user.id, demoWorkspaceId, body.data.name ?? 'My event', getAccountLimits().events);
    if (!result.ok) {
      if (result.reason === 'no_demo') {
        session.demoWorkspaceId = undefined;
        await session.save();
        return NextResponse.json({ success: false, error: 'no_demo' }, { status: 404 });
      }
      return NextResponse.json({ success: false, error: 'event_limit' }, { status: 409 });
    }

    session.demoWorkspaceId = undefined;
    await session.save();
    return NextResponse.json({ success: true, id: result.id });
  } catch (error) {
    console.error('Error saving the demo into the account:', error);
    return NextResponse.json({ success: false, error: 'Could not save the demo' }, { status: 500 });
  }
}
