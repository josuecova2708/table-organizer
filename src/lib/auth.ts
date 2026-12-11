import { createHash, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getIronSession, type IronSession } from 'iron-session';
import { getSessionOptions, type SessionData } from '@/lib/session';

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

export type SessionResult =
  | { session: IronSession<SessionData>; response?: never }
  | { session?: never; response: NextResponse };

/** For route handlers: returns the session, or a 401 response to send back. */
export async function requireSession(): Promise<SessionResult> {
  const session = await getSession();
  if (!session.isLoggedIn) {
    return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  return { session };
}
