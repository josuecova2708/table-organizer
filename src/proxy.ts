import { NextRequest, NextResponse } from 'next/server';
import { unsealData } from 'iron-session';
import { getSessionOptions, type SessionData } from '@/lib/session';

/** API routes reachable without a session. Each one does its own checks. */
const PUBLIC_API_PREFIXES = ['/api/auth', '/api/demo', '/api/cron'];

/** Pages that need a signed-in account (the demo planner needs a demo instead). */
const ACCOUNT_PAGES = ['/events', '/account'];

const matches = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

async function readSession(request: NextRequest): Promise<Partial<SessionData>> {
  const options = getSessionOptions();
  const sealed = request.cookies.get(options.cookieName)?.value;
  if (!sealed) return {};
  try {
    return await unsealData<Partial<SessionData>>(sealed, { password: options.password });
  } catch {
    return {};
  }
}

/**
 * First line of defense only: it checks that the cookie is genuine, not that
 * the account or demo still exists. Every route handler checks the session
 * itself, so a matcher mistake here can't expose data.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = await readSession(request);

  if (pathname.startsWith('/api/')) {
    if (PUBLIC_API_PREFIXES.some((prefix) => matches(pathname, prefix))) return NextResponse.next();
    if (session.userId || session.demoWorkspaceId) return NextResponse.next();
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (ACCOUNT_PAGES.some((prefix) => matches(pathname, prefix))) {
    if (session.userId) return NextResponse.next();
    const login = new URL('/login', request.url);
    login.searchParams.set('next', pathname);
    return NextResponse.redirect(login);
  }

  // The demo planner
  if (!session.demoWorkspaceId) return NextResponse.redirect(new URL('/', request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ['/planner/:path*', '/events/:path*', '/account/:path*', '/api/:path*'],
};
