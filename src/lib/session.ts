import type { SessionOptions } from 'iron-session';

export interface SessionData {
  isLoggedIn: boolean;
}

export const defaultSession: SessionData = {
  isLoggedIn: false,
};

export const MIN_SECRET_LENGTH = 32;

/**
 * Validates SESSION_SECRET. There is intentionally no fallback: a missing or
 * short secret would let anyone forge session cookies.
 */
export function readSessionSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = env.SESSION_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `SESSION_SECRET must be set and at least ${MIN_SECRET_LENGTH} characters long. ` +
        `Generate one with: node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
    );
  }
  return secret;
}

let cachedOptions: SessionOptions | null = null;

/**
 * Built lazily (not at import time) so `next build` can compile route modules
 * without runtime secrets, while every request still fails closed.
 */
export function getSessionOptions(): SessionOptions {
  if (cachedOptions) return cachedOptions;
  cachedOptions = {
    password: readSessionSecret(),
    cookieName: 'wedding_table_session',
    cookieOptions: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 60 * 60 * 24 * 30, // 30 days
      sameSite: 'lax',
    },
  };
  return cachedOptions;
}
