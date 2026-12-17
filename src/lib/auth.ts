import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getIronSession, type IronSession } from 'iron-session';
import { prisma } from '@/lib/prisma';
import { getSessionOptions, type SessionData } from '@/lib/session';

export async function getSession(): Promise<IronSession<SessionData>> {
  return getIronSession<SessionData>(await cookies(), getSessionOptions());
}

type Result<T> = { context: T; response?: never } | { context?: never; response: NextResponse };

const unauthorized = (error = 'Unauthorized') => NextResponse.json({ error }, { status: 401 });
const notFound = () => NextResponse.json({ error: 'Event not found' }, { status: 404 });

/** Signs the visitor in, keeping their demo (if any) so it can still be saved into the account. */
export async function startUserSession(
  session: IronSession<SessionData>,
  user: { id: string; sessionVersion: number }
) {
  session.userId = user.id;
  session.sessionVersion = user.sessionVersion;
  await session.save();
}

export interface UserContext {
  session: IronSession<SessionData>;
  user: { id: string; email: string; sessionVersion: number };
}

/**
 * For route handlers: the signed-in user, or a 401 to send back. A session
 * from before a password change or recovery (older sessionVersion) is
 * signed out here.
 */
export async function requireUser(): Promise<Result<UserContext>> {
  const session = await getSession();
  if (!session.userId) return { response: unauthorized() };

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, sessionVersion: true },
  });
  if (!user || user.sessionVersion !== session.sessionVersion) {
    session.userId = undefined;
    session.sessionVersion = undefined;
    await session.save();
    return { response: unauthorized() };
  }
  return { context: { session, user } };
}

export interface EventContext extends UserContext {
  workspaceId: string;
}

/**
 * The signed-in user's event, or a response to send back. An event the user
 * is not a member of answers 404, exactly like one that does not exist, so
 * event ids cannot be probed. Every data query must use the returned
 * workspaceId and nothing from the request body.
 */
export async function requireEventAccess(eventId: string): Promise<Result<EventContext>> {
  const auth = await requireUser();
  if (auth.response) return auth;

  const membership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: eventId, userId: auth.context.user.id } },
    select: { workspace: { select: { isDemo: true } } },
  });
  if (!membership || membership.workspace.isDemo) return { response: notFound() };

  return { context: { ...auth.context, workspaceId: eventId } };
}

export interface DemoContext {
  session: IronSession<SessionData>;
  workspaceId: string;
}

/**
 * The visitor's own demo workspace, or a 401. A demo that was cleaned up,
 * recycled or saved into an account yields `demo_expired` and is forgotten.
 */
export async function requireDemoWorkspace(): Promise<Result<DemoContext>> {
  const session = await getSession();
  const workspaceId = session.demoWorkspaceId;
  if (!workspaceId) return { response: unauthorized() };

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { isDemo: true },
  });
  if (!workspace?.isDemo) {
    session.demoWorkspaceId = undefined;
    await session.save();
    return { response: unauthorized('demo_expired') };
  }
  return { context: { session, workspaceId } };
}
