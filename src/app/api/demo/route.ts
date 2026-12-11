import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { getClientIp } from '@/lib/client-ip';
import { getDemoConfig } from '@/lib/demo-config';
import { createDemoWorkspace } from '@/lib/demo';
import { demoLimiter } from '@/lib/limiters';

/**
 * Starts (or resumes) a public demo. A visitor whose session already points to
 * a live demo workspace gets it back; otherwise a new seeded workspace is
 * created, subject to the per-IP limit and the global cap.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();

    if (session.isLoggedIn && session.mode === 'demo' && session.workspaceId) {
      const existing = await prisma.workspace.findUnique({
        where: { id: session.workspaceId },
        select: { isDemo: true },
      });
      if (existing?.isDemo) return NextResponse.json({ success: true, resumed: true });
    }

    const result = await createDemoWorkspace(prisma, {
      ip: getClientIp(request.headers),
      config: getDemoConfig(),
      limiter: demoLimiter,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          success: false,
          error: 'Too many demos started from your network today. Please try again later.',
        },
        { status: 429, headers: { 'Retry-After': String(result.retryAfterSec) } }
      );
    }

    session.isLoggedIn = true;
    session.workspaceId = result.workspaceId;
    session.mode = 'demo';
    await session.save();

    return NextResponse.json({ success: true, resumed: false });
  } catch (error) {
    console.error('Error starting demo:', error);
    return NextResponse.json({ success: false, error: 'Could not start the demo' }, { status: 500 });
  }
}
