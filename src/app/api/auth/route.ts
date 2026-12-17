import { NextResponse } from 'next/server';
import { getSession, requireUser } from '@/lib/auth';
import { NO_STORE } from '@/lib/api-response';

/** Who is visiting: the signed-in account (if any) and whether they have a demo. */
export async function GET() {
  const session = await getSession();
  const auth = session.userId ? await requireUser() : null;
  return NextResponse.json(
    {
      user: auth?.context ? { email: auth.context.user.email } : null,
      hasDemo: Boolean(session.demoWorkspaceId),
    },
    { headers: NO_STORE }
  );
}
