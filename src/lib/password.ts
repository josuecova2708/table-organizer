import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest();

/** Constant-time string comparison (hashing first gives equal-length buffers). */
export function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(sha256(a), sha256(b));
}

/**
 * scrypt parameters (OWASP: N=2^15, r=8, p=1 needs 32 MiB). They are stored in
 * every hash, so they can be raised later without breaking existing accounts.
 */
const PARAMS = { N: 2 ** 15, r: 8, p: 1 } as const;
const KEY_LENGTH = 32;
const SALT_BYTES = 16;
const MAX_MEMORY = 64 * 1024 * 1024;

function deriveKey(secret: string, salt: Buffer, options: ScryptOptions, keyLength: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(secret.normalize('NFKC'), salt, keyLength, { ...options, maxmem: MAX_MEMORY }, (error, key) =>
      error ? reject(error) : resolve(key)
    );
  });
}

/** Hashes a secret as `scrypt$N$r$p$<salt>$<hash>` (base64url parts). */
export async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await deriveKey(secret, salt, PARAMS, KEY_LENGTH);
  return ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p, salt.toString('base64url'), key.toString('base64url')].join('$');
}

/** Checks a secret against a stored hash in constant time. A malformed hash never matches. */
export async function verifySecret(secret: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, saltPart, keyPart] = stored.split('$');
  const N = Number(n), R = Number(r), P = Number(p);
  if (scheme !== 'scrypt' || !saltPart || !keyPart || ![N, R, P].every(Number.isSafeInteger)) return false;
  const expected = Buffer.from(keyPart, 'base64url');
  if (expected.length === 0) return false;
  try {
    const key = await deriveKey(secret, Buffer.from(saltPart, 'base64url'), { N, r: R, p: P }, expected.length);
    return timingSafeEqual(key, expected);
  } catch {
    return false;
  }
}

let dummyHash: Promise<string> | null = null;

/**
 * Burns the same scrypt work as a real check. Used when the account does not
 * exist, so response times do not reveal which emails are registered.
 */
export async function verifyAgainstDummy(secret: string): Promise<false> {
  dummyHash ??= hashSecret(randomBytes(16).toString('hex'));
  await verifySecret(secret, await dummyHash);
  return false;
}

/** Crockford base32 without look-alike characters (no I, L, O, U). */
const RECOVERY_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** A one-time recovery code: 20 random base32 characters (100 bits), shown as XXXXX-XXXXX-XXXXX-XXXXX. */
export function generateRecoveryCode(): string {
  const chars = [...randomBytes(20)].map((byte) => RECOVERY_ALPHABET[byte % 32]);
  return [0, 5, 10, 15].map((i) => chars.slice(i, i + 5).join('')).join('-');
}

/** Accepts codes typed in lower case, with spaces or without dashes. */
export function normalizeRecoveryCode(code: string): string {
  return code.toUpperCase().replace(/[^0-9A-Z]/g, '');
}
