import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { as, json, request, resetVisitors } from './helpers';

vi.mock('next/headers', async () => {
  const helpers = await import('./helpers');
  return { cookies: async () => helpers.cookieStore() };
});

const { prisma } = await import('@/lib/prisma');
const signupRoute = await import('@/app/api/auth/signup/route');
const loginRoute = await import('@/app/api/auth/login/route');
const logoutRoute = await import('@/app/api/auth/logout/route');
const recoverRoute = await import('@/app/api/auth/recover/route');
const changeRoute = await import('@/app/api/auth/change-password/route');
const meRoute = await import('@/app/api/auth/route');

const PASSWORD = 'a-long-test-password';
const post = (path: string, body: unknown, ip = '192.0.2.10') => request(path, { method: 'POST', ip, body });
const signup = async (email: string, password = PASSWORD, ip?: string) =>
  json(await signupRoute.POST(post('/api/auth/signup', { email, password }, ip)));
const login = async (email: string, password = PASSWORD, ip?: string) =>
  json(await loginRoute.POST(post('/api/auth/login', { email, password }, ip)));
const me = async () => (await json(await meRoute.GET())).body;

beforeEach(async () => {
  resetVisitors();
  await prisma.$executeRawUnsafe('TRUNCATE "Workspace", "User", "RateLimitBucket" CASCADE');
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('sign up and log in', () => {
  it('creates an account, stores only hashes, and signs it in', async () => {
    await as('ana', async () => {
      const res = await signup('  Ana@Example.COM ');
      expect(res.status).toBe(201);
      expect(res.body.recoveryCode).toMatch(/^[0-9A-Z]{5}(-[0-9A-Z]{5}){3}$/);
      expect(await me()).toEqual({ user: { email: 'ana@example.com' }, hasDemo: false });
    });

    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'ana@example.com' } });
    expect(user.passwordHash).toMatch(/^scrypt\$/);
    expect(user.passwordHash).not.toContain(PASSWORD);
    expect(user.recoveryCodeHash).toMatch(/^scrypt\$/);
  });

  it('rejects a duplicate email, a short password and a bad email', async () => {
    await as('ana', () => signup('ana@example.com'));
    await as('other', async () => {
      expect((await signup('ANA@example.com')).status).toBe(409);
      expect((await signup('new@example.com', 'short')).status).toBe(400);
      expect((await signup('not-an-email')).status).toBe(400);
      expect((await me()).user).toBeNull();
    });
  });

  it('answers a wrong password and an unknown email the same way', async () => {
    await as('ana', () => signup('ana@example.com'));
    await as('guest', async () => {
      const wrong = await login('ana@example.com', 'not-the-password');
      const unknown = await login('nobody@example.com', 'not-the-password');
      expect(wrong).toEqual({ status: 401, body: { success: false, error: 'invalid_credentials' } });
      expect(unknown).toEqual(wrong);
      expect((await login('ana@example.com')).status).toBe(200);
      expect((await me()).user).toEqual({ email: 'ana@example.com' });
    });
  });

  it('locks an email after 5 failed logins, from any IP', async () => {
    await as('ana', () => signup('ana@example.com'));
    await as('attacker', async () => {
      for (let i = 0; i < 5; i++) {
        expect((await login('ana@example.com', 'guess-' + i, `192.0.2.${100 + i}`)).status).toBe(401);
      }
      const blocked = await login('ana@example.com', PASSWORD, '192.0.2.200');
      expect(blocked.status).toBe(429);
    });
  });

  it('limits sign ups per IP', async () => {
    await as('bot', async () => {
      for (let i = 0; i < 5; i++) expect((await signup(`bot${i}@example.com`, PASSWORD, '192.0.2.77')).status).toBe(201);
      expect((await signup('bot5@example.com', PASSWORD, '192.0.2.77')).status).toBe(429);
    });
  });

  it('log out clears the session', async () => {
    await as('ana', async () => {
      await signup('ana@example.com');
      await logoutRoute.POST();
      expect((await me()).user).toBeNull();
    });
  });
});

describe('password recovery and change', () => {
  it('the recovery code resets the password once and signs out other sessions', async () => {
    const code = await as('laptop', async () => (await signup('ana@example.com')).body.recoveryCode as string);
    await as('phone', () => login('ana@example.com'));

    await as('stranger', async () => {
      const wrongCode = await json(
        await recoverRoute.POST(post('/api/auth/recover', { email: 'ana@example.com', recoveryCode: 'AAAAA-AAAAA-AAAAA-AAAAA', newPassword: 'brand-new-password' }))
      );
      expect(wrongCode.status).toBe(401);

      // Lower case and spaces are fine
      const ok = await json(
        await recoverRoute.POST(post('/api/auth/recover', { email: 'ana@example.com', recoveryCode: code.toLowerCase().replaceAll('-', ' '), newPassword: 'brand-new-password' }))
      );
      expect(ok.status).toBe(200);
      expect(ok.body.recoveryCode).not.toBe(code);
      expect((await me()).user).toEqual({ email: 'ana@example.com' });
    });

    // Older sessions are signed out
    expect((await as('laptop', me)).user).toBeNull();
    expect((await as('phone', me)).user).toBeNull();

    await as('anyone', async () => {
      expect((await login('ana@example.com')).status).toBe(401);
      expect((await login('ana@example.com', 'brand-new-password')).status).toBe(200);
      // The old code was single-use
      const reuse = await json(
        await recoverRoute.POST(post('/api/auth/recover', { email: 'ana@example.com', recoveryCode: code, newPassword: 'another-password-1' }))
      );
      expect(reuse.status).toBe(401);
    });
  });

  it('changing the password keeps this session and ends the others', async () => {
    await as('laptop', () => signup('ana@example.com'));
    await as('phone', () => login('ana@example.com'));

    await as('laptop', async () => {
      const wrong = await json(await changeRoute.POST(post('/api/auth/change-password', { currentPassword: 'nope', newPassword: 'brand-new-password' })));
      expect(wrong.status).toBe(401);
      const ok = await json(await changeRoute.POST(post('/api/auth/change-password', { currentPassword: PASSWORD, newPassword: 'brand-new-password' })));
      expect(ok.status).toBe(200);
      expect((await me()).user).toEqual({ email: 'ana@example.com' });
    });
    expect((await as('phone', me)).user).toBeNull();
  });
});
