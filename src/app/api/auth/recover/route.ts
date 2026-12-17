import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, startUserSession } from '@/lib/auth';
import { getClientIp } from '@/lib/client-ip';
import { authEmailLimiter, authIpLimiter } from '@/lib/limiters';
import {
  generateRecoveryCode,
  hashSecret,
  normalizeRecoveryCode,
  verifyAgainstDummy,
  verifySecret,
} from '@/lib/password';
import { parseJsonBody, recoverSchema } from '@/lib/validation';
import { checkLimits, hitAll, invalidRequest, NO_STORE } from '@/lib/api-response';
import type { RateLimiter } from '@/lib/rate-limit';

/**
 * Resets a forgotten password with the account's recovery code. The code is
 * single-use: a new one is issued, and every other session is signed out.
 */
export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request, recoverSchema);
  if (body.issues) return invalidRequest(body.issues);
  const { email, recoveryCode, newPassword } = body.data;

  const limits: [RateLimiter, string][] = [
    [authIpLimiter, `auth:ip:${getClientIp(request.headers)}`],
    [authEmailLimiter, `auth:email:${email}`],
  ];
  const limited = await checkLimits(limits);
  if (limited) return limited;

  try {
    const code = normalizeRecoveryCode(recoveryCode);
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, recoveryCodeHash: true },
    });
    const valid = user ? await verifySecret(code, user.recoveryCodeHash) : await verifyAgainstDummy(code);

    if (!user || !valid) {
      await hitAll(limits);
      return NextResponse.json({ success: false, error: 'invalid_recovery' }, { status: 401 });
    }

    const nextCode = generateRecoveryCode();
    const [passwordHash, recoveryCodeHash] = await Promise.all([
      hashSecret(newPassword),
      hashSecret(normalizeRecoveryCode(nextCode)),
    ]);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, recoveryCodeHash, sessionVersion: { increment: 1 } },
      select: { id: true, email: true, sessionVersion: true },
    });

    await authEmailLimiter.reset(`auth:email:${email}`);
    await startUserSession(await getSession(), updated);
    return NextResponse.json(
      { success: true, email: updated.email, recoveryCode: nextCode },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error('Error recovering account:', error);
    return NextResponse.json({ success: false, error: 'Could not reset the password' }, { status: 500 });
  }
}
