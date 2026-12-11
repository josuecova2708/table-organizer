import { describe, expect, it } from 'vitest';
import { verifyPassword } from '@/lib/password';
import { readSessionSecret } from '@/lib/session';
import { createMemoryRateLimiter } from '@/lib/rate-limit';
import { getClientIp } from '@/lib/client-ip';
import { getDemoConfig } from '@/lib/demo-config';

describe('verifyPassword', () => {
  it('accepts the right password and rejects a wrong one', () => {
    expect(verifyPassword('correct horse', 'correct horse')).toBe('ok');
    expect(verifyPassword('correct hors', 'correct horse')).toBe('invalid');
  });

  it('fails closed when no password is configured', () => {
    expect(verifyPassword('anything', undefined)).toBe('not_configured');
    expect(verifyPassword('', '')).toBe('not_configured');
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
