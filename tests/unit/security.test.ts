import { describe, expect, it } from 'vitest';
import { generateRecoveryCode, hashSecret, normalizeRecoveryCode, verifySecret } from '@/lib/password';
import { readSessionSecret } from '@/lib/session';
import { createMemoryRateLimiter } from '@/lib/rate-limit';
import { getClientIp } from '@/lib/client-ip';
import { getDemoConfig } from '@/lib/demo-config';
import { safeNextPath } from '@/lib/auth-client';
import { getAccountLimits } from '@/lib/validation';

describe('password hashing', () => {
  it('verifies the right password and rejects a wrong one', async () => {
    const hash = await hashSecret('correct horse battery');
    expect(hash).toMatch(/^scrypt\$32768\$8\$1\$[\w-]+\$[\w-]+$/);
    expect(hash).not.toContain('correct horse');
    expect(await verifySecret('correct horse battery', hash)).toBe(true);
    expect(await verifySecret('correct horse batter', hash)).toBe(false);
  });

  it('salts every hash, so equal passwords hash differently', async () => {
    const [a, b] = await Promise.all([hashSecret('same password'), hashSecret('same password')]);
    expect(a).not.toBe(b);
    expect(await verifySecret('same password', b)).toBe(true);
  });

  it('never matches a malformed hash', async () => {
    for (const stored of ['', 'plain-text', 'scrypt$x$8$1$abc$def', 'bcrypt$1$2$3$abc$def', 'scrypt$32768$8$1$abc$']) {
      expect(await verifySecret('anything', stored)).toBe(false);
    }
  });
});

describe('recovery codes', () => {
  it('are random, readable and accepted however they are typed', () => {
    const code = generateRecoveryCode();
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{5}(-[0-9A-HJKMNP-TV-Z]{5}){3}$/);
    expect(generateRecoveryCode()).not.toBe(code);
    expect(normalizeRecoveryCode(` ${code.toLowerCase().replaceAll('-', ' ')} `)).toBe(code.replaceAll('-', ''));
  });
});

describe('readSessionSecret', () => {
  it('requires a secret of at least 32 characters', () => {
    expect(() => readSessionSecret({} as NodeJS.ProcessEnv)).toThrow(/SESSION_SECRET/);
    expect(() => readSessionSecret({ SESSION_SECRET: 'short' } as unknown as NodeJS.ProcessEnv)).toThrow();
    const secret = 'x'.repeat(32);
    expect(readSessionSecret({ SESSION_SECRET: secret } as unknown as NodeJS.ProcessEnv)).toBe(secret);
  });
});

describe('memory rate limiter', () => {
  it('blocks after the limit and allows again after the window', async () => {
    let now = 0;
    const limiter = createMemoryRateLimiter({ limit: 2, windowMs: 1000 }, () => now);

    await limiter.hit('k');
    await limiter.hit('k');
    expect(await limiter.check('k')).toEqual({ allowed: false, retryAfterSec: 1 });
    expect((await limiter.check('other')).allowed).toBe(true);

    now = 1000;
    expect((await limiter.check('k')).allowed).toBe(true);
  });
});

describe('getClientIp', () => {
  it('prefers x-real-ip, then the first x-forwarded-for entry', () => {
    expect(getClientIp(new Headers({ 'x-real-ip': '203.0.113.1', 'x-forwarded-for': '198.51.100.2' }))).toBe('203.0.113.1');
    expect(getClientIp(new Headers({ 'x-forwarded-for': '198.51.100.2, 10.0.0.1' }))).toBe('198.51.100.2');
    expect(getClientIp(new Headers())).toBe('unknown');
  });
});

describe('getDemoConfig', () => {
  it('reads limits from the environment and ignores invalid values', () => {
    expect(getDemoConfig({ DEMO_MAX_PER_IP: '5', DEMO_MAX_ACTIVE: '50' } as unknown as NodeJS.ProcessEnv)).toMatchObject({
      maxPerIp: 5,
      maxActive: 50,
    });
    expect(getDemoConfig({ DEMO_MAX_PER_IP: 'abc', DEMO_MAX_ACTIVE: '-1' } as unknown as NodeJS.ProcessEnv)).toMatchObject({
      maxPerIp: 3,
      maxActive: 300,
    });
  });
});

describe('safeNextPath', () => {
  it('only follows same-site paths after signing in', () => {
    expect(safeNextPath('/events/abc')).toBe('/events/abc');
    expect(safeNextPath('https://evil.example')).toBe('/events');
    expect(safeNextPath('//evil.example')).toBe('/events');
    expect(safeNextPath('/\\evil.example')).toBe('/events');
    expect(safeNextPath(null)).toBe('/events');
  });
});

describe('getAccountLimits', () => {
  it('reads positive integer overrides and falls back otherwise', () => {
    expect(getAccountLimits({ ACCOUNT_MAX_EVENTS: '5', ACCOUNT_MAX_GUESTS: '0' } as unknown as NodeJS.ProcessEnv)).toEqual({
      tables: 100,
      guests: 1000,
      groups: 30,
      events: 5,
    });
  });
});
