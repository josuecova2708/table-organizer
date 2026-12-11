import { NextRequest, NextResponse } from 'next/server';
import { getSession, verifyPassword } from '@/lib/auth';
import { getClientIp } from '@/lib/client-ip';
import { prisma } from '@/lib/prisma';
import { PRIVATE_WORKSPACE_ID } from '@/lib/session';
import { loginLimiter } from '@/lib/limiters';
import { loginSchema, parseJsonBody } from '@/lib/validation';

export async function GET() {
  const session = await getSession();
  return NextResponse.json({
    isLoggedIn: Boolean(session.isLoggedIn),
    mode: session.isLoggedIn ? (session.mode ?? null) : null,
  });
}

export async function POST(request: NextRequest) {
  const key = `login:${getClientIp(request.headers)}`;

  const status = await loginLimiter.check(key);
  if (!status.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many login attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(status.retryAfterSec) } }
    );
  }

  const body = await parseJsonBody(request, loginSchema);
  if (body.issues) {
    return NextResponse.json(
      { success: false, error: 'Invalid request', issues: body.issues },
      { status: 400 }
    );
  }

  const result = verifyPassword(body.data.password);

  if (result === 'not_configured') {
    console.error('Private login is disabled: AUTH_PASSWORD is not set.');
    return NextResponse.json(
      { success: false, error: 'Private login is not configured on this server.' },
      { status: 503 }
    );
  }

  if (result === 'invalid') {
    await loginLimiter.hit(key);
    return NextResponse.json({ success: false, error: 'Incorrect password' }, { status: 401 });
  }

  await loginLimiter.reset(key);

  // The migration creates this row; upsert keeps a fresh database working too.
  await prisma.workspace.upsert({
    where: { id: PRIVATE_WORKSPACE_ID },
    update: {},
    create: { id: PRIVATE_WORKSPACE_ID, name: 'Private workspace', isDemo: false },
  });

  const session = await getSession();
  session.isLoggedIn = true;
  session.workspaceId = PRIVATE_WORKSPACE_ID;
  session.mode = 'private';
  await session.save();
  return NextResponse.json({ success: true });
}

export async function DELETE() {
  const session = await getSession();
  session.destroy();
  return NextResponse.json({ success: true });
}
