import { createHash, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getIronSession, type IronSession } from 'iron-session';
import { prisma } from '@/lib/prisma';
import { getSessionOptions, type SessionData, type WorkspaceMode } from '@/lib/session';

export type PasswordCheck = 'ok' | 'invalid' | 'not_configured';

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest();

/**
 * Compares in constant time. Hashing both sides first gives equal-length
 * buffers, so neither the content nor the length of the secret leaks via timing.
 * With no AUTH_PASSWORD configured, private login is disabled (fails closed).
 */
export function verifyPassword(
  input: string,
  expected: string | undefined = process.env.AUTH_PASSWORD
): PasswordCheck {
  if (!expected) return 'not_configured';
  return timingSafeEqual(sha256(input), sha256(expected)) ? 'ok' : 'invalid';
}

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
