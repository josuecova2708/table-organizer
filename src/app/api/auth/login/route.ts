import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, startUserSession } from '@/lib/auth';
import { getClientIp } from '@/lib/client-ip';
import { authEmailLimiter, authIpLimiter } from '@/lib/limiters';
import { verifyAgainstDummy, verifySecret } from '@/lib/password';
import { loginSchema, parseJsonBody } from '@/lib/validation';
import { checkLimits, hitAll, invalidRequest, NO_STORE } from '@/lib/api-response';
import type { RateLimiter } from '@/lib/rate-limit';

/**
 * Signs in with email and password. An unknown email and a wrong password get
 * the same answer and take the same time, so it can't be used to find accounts.
 */
export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request, loginSchema);
  if (body.issues) return invalidRequest(body.issues);
  const { email, password } = body.data;

  const limits: [RateLimiter, string][] = [
    [authIpLimiter, `auth:ip:${getClientIp(request.headers)}`],
    [authEmailLimiter, `auth:email:${email}`],
  ];
  const limited = await checkLimits(limits);
  if (limited) return limited;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, passwordHash: true, sessionVersion: true },
    });
    const valid = user ? await verifySecret(password, user.passwordHash) : await verifyAgainstDummy(password);

    if (!user || !valid) {
      await hitAll(limits);
      return NextResponse.json({ success: false, error: 'invalid_credentials' }, { status: 401 });
    }

    await authEmailLimiter.reset(`auth:email:${email}`);
    await startUserSession(await getSession(), user);
    return NextResponse.json({ success: true, email: user.email }, { headers: NO_STORE });
  } catch (error) {
    console.error('Error signing in:', error);
    return NextResponse.json({ success: false, error: 'Could not sign in' }, { status: 500 });
  }
}
