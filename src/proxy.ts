import { NextRequest, NextResponse } from 'next/server';
import { unsealData } from 'iron-session';
import { getSessionOptions, type SessionData } from '@/lib/session';

/** API routes reachable without a session. Each one does its own checks. */
const PUBLIC_API_PREFIXES = ['/api/auth', '/api/demo', '/api/cron'];

function isPublicApi(pathname: string): boolean {
  return PUBLIC_API_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

async function hasSession(request: NextRequest): Promise<boolean> {
  const options = getSessionOptions();
  const sealed = request.cookies.get(options.cookieName)?.value;
  if (!sealed) return false;
  try {
    const data = await unsealData<Partial<SessionData>>(sealed, {
      password: options.password,
    });
    return data.isLoggedIn === true;
  } catch {
    return false;
  }
}

/**
 * First line of defense only: every API route handler also checks the session
 * itself, so a matcher mistake here can't expose data.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/api/')) {
    if (isPublicApi(pathname) || (await hasSession(request))) return NextResponse.next();
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!(await hasSession(request))) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/planner/:path*', '/api/:path*'],
};
