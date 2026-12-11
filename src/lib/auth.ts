import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getIronSession, type IronSession } from 'iron-session';
import { prisma } from '@/lib/prisma';
import { getSessionOptions, type SessionData, type WorkspaceMode } from '@/lib/session';

export { verifyPassword, type PasswordCheck } from '@/lib/password';

export async function getSession(): Promise<IronSession<SessionData>> {
  return getIronSession<SessionData>(await cookies(), getSessionOptions());
}

export interface WorkspaceContext {
  session: IronSession<SessionData>;
  workspaceId: string;
  mode: WorkspaceMode;
}

export type WorkspaceResult =
  | { context: WorkspaceContext; response?: never }
  | { context?: never; response: NextResponse };

const unauthorized = (error: string) => NextResponse.json({ error }, { status: 401 });

/**
 * For route handlers: resolves the session's workspace, or returns a 401 to
 * send back. Every data query must use the returned workspaceId and nothing
 * from the request body. A demo workspace that was cleaned up or recycled
 * yields `demo_expired`, and the stale session is cleared.
 */
export async function requireWorkspace(): Promise<WorkspaceResult> {
  const session = await getSession();
  const { workspaceId, mode } = session;
  if (!session.isLoggedIn || !workspaceId || !mode) return { response: unauthorized('Unauthorized') };

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { isDemo: true },
  });
  if (!workspace || workspace.isDemo !== (mode === 'demo')) {
    session.destroy();
    return { response: unauthorized(mode === 'demo' ? 'demo_expired' : 'Unauthorized') };
  }

  return { context: { session, workspaceId, mode } };
}
