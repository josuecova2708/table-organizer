import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession, startUserSession } from '@/lib/auth';
import { getClientIp } from '@/lib/client-ip';
import { signupLimiter } from '@/lib/limiters';
import { generateRecoveryCode, hashSecret, normalizeRecoveryCode } from '@/lib/password';
import { parseJsonBody, signupSchema } from '@/lib/validation';
import { checkLimits, invalidRequest, NO_STORE } from '@/lib/api-response';

/**
 * Creates an account and signs it in. The response carries the recovery code,
 * the only way to reset a forgotten password (no email is sent). It is shown
 * once and stored only as a hash.
 */
export async function POST(request: NextRequest) {
  const ipKey = `signup:ip:${getClientIp(request.headers)}`;
  const limited = await checkLimits([[signupLimiter, ipKey]]);
  if (limited) return limited;

  const body = await parseJsonBody(request, signupSchema);
  if (body.issues) return invalidRequest(body.issues);
  await signupLimiter.hit(ipKey);

  const { email, password } = body.data;
  const recoveryCode = generateRecoveryCode();

  try {
    const [passwordHash, recoveryCodeHash] = await Promise.all([
      hashSecret(password),
      hashSecret(normalizeRecoveryCode(recoveryCode)),
    ]);
    const user = await prisma.user.create({
      data: { email, passwordHash, recoveryCodeHash },
      select: { id: true, email: true, sessionVersion: true },
    });

    await startUserSession(await getSession(), user);
    return NextResponse.json(
      { success: true, email: user.email, recoveryCode },
      { status: 201, headers: NO_STORE }
    );
  } catch (error) {
    // Without email verification there is no way to hide that an address is
    // registered; the per-IP signup limit keeps this from being used to scan.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'email_taken' },
        { status: 409, headers: NO_STORE }
      );
    }
    console.error('Error creating account:', error);
    return NextResponse.json({ success: false, error: 'Could not create the account' }, { status: 500 });
  }
}
