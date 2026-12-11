import { createHash, timingSafeEqual } from 'crypto';

export type PasswordCheck = 'ok' | 'invalid' | 'not_configured';

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest();

/** Constant-time string comparison (hashing first gives equal-length buffers). */
export function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(sha256(a), sha256(b));
}

/**
 * Checks the private-workspace password. Neither the content nor the length of
 * the secret leaks via timing. With no AUTH_PASSWORD configured, private login
 * is disabled (fails closed).
 */
export function verifyPassword(
  input: string,
  expected: string | undefined = process.env.AUTH_PASSWORD
): PasswordCheck {
  if (!expected) return 'not_configured';
  return safeEqual(input, expected) ? 'ok' : 'invalid';
}
