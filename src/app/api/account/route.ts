import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { deleteAccount, exportAccount } from '@/lib/events';
import { verifySecret } from '@/lib/password';
import { authEmailLimiter } from '@/lib/limiters';
import { parseJsonBody } from '@/lib/validation';
import { checkLimits, invalidRequest, NO_STORE } from '@/lib/api-response';
import { z } from 'zod';

/** "Download my data": the account and all its events as JSON. */
export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;

  try {
    const data = await exportAccount(prisma, auth.context.user.id);
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        ...NO_STORE,
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="table-organizer-export.json"',
      },
    });
  } catch (error) {
    console.error('Error exporting account:', error);
    return NextResponse.json({ error: 'Could not export your data' }, { status: 500 });
  }
}

const deleteSchema = z.object({ password: z.string().min(1).max(128) });

/** Deletes the account and its events. Asks for the password again. */
export async function DELETE(request: NextRequest) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { session, user } = auth.context;

  const body = await parseJsonBody(request, deleteSchema);
  if (body.issues) return invalidRequest(body.issues);

  const emailKey = `auth:email:${user.email}`;
  const limited = await checkLimits([[authEmailLimiter, emailKey]]);
  if (limited) return limited;

  try {
    const { passwordHash } = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { passwordHash: true },
    });
    if (!(await verifySecret(body.data.password, passwordHash))) {
      await authEmailLimiter.hit(emailKey);
      return NextResponse.json({ success: false, error: 'wrong_password' }, { status: 401 });
    }

    await deleteAccount(prisma, user.id);
    session.destroy();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting account:', error);
    return NextResponse.json({ success: false, error: 'Could not delete the account' }, { status: 500 });
  }
}
