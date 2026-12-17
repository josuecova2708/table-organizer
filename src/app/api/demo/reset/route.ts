import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireDemoWorkspace } from '@/lib/auth';
import { resetDemoWorkspace } from '@/lib/demo';

/** Restores the caller's own demo workspace to the sample data. */
export async function POST() {
  const auth = await requireDemoWorkspace();
  if (auth.response) return auth.response;
  const { workspaceId } = auth.context;

  try {
    const reset = await resetDemoWorkspace(prisma, workspaceId);
    if (!reset) return NextResponse.json({ error: 'demo_expired' }, { status: 401 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error resetting demo:', error);
    return NextResponse.json({ error: 'Could not reset the demo' }, { status: 500 });
  }
}
