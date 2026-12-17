import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser, startUserSession } from '@/lib/auth';
import { authEmailLimiter } from '@/lib/limiters';
import { hashSecret, verifySecret } from '@/lib/password';
import { changePasswordSchema, parseJsonBody } from '@/lib/validation';
import { checkLimits, invalidRequest, NO_STORE } from '@/lib/api-response';

/** Changes the password. Other sessions are signed out; this one stays signed in. */
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { session, user } = auth.context;

  const body = await parseJsonBody(request, changePasswordSchema);
  if (body.issues) return invalidRequest(body.issues);

  const emailKey = `auth:email:${user.email}`;
  const limited = await checkLimits([[authEmailLimiter, emailKey]]);
  if (limited) return limited;

  try {
    const { passwordHash } = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { passwordHash: true },
    });
    if (!(await verifySecret(body.data.currentPassword, passwordHash))) {
      await authEmailLimiter.hit(emailKey);
      return NextResponse.json({ success: false, error: 'wrong_password' }, { status: 401 });
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashSecret(body.data.newPassword), sessionVersion: { increment: 1 } },
      select: { id: true, sessionVersion: true },
    });
    await startUserSession(session, updated);
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    console.error('Error changing password:', error);
    return NextResponse.json({ success: false, error: 'Could not change the password' }, { status: 500 });
  }
}
