import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireWorkspace } from '@/lib/auth';
import { resetDemoWorkspace } from '@/lib/demo';

/** Restores the caller's own demo workspace to the sample data. */
export async function POST() {
  const auth = await requireWorkspace();
  if (auth.response) return auth.response;
  const { workspaceId, mode } = auth.context;

  if (mode !== 'demo') {
    return NextResponse.json({ error: 'Only demo workspaces can be reset' }, { status: 403 });
  }

  try {
    const reset = await resetDemoWorkspace(prisma, workspaceId);
    if (!reset) return NextResponse.json({ error: 'demo_expired' }, { status: 401 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error resetting demo:', error);
    return NextResponse.json({ error: 'Could not reset the demo' }, { status: 500 });
  }
}
