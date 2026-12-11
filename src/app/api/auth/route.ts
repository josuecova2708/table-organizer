import { NextRequest, NextResponse } from 'next/server';
import { getSession, verifyPassword } from '@/lib/auth';
import { getClientIp } from '@/lib/client-ip';
import { loginLimiter } from '@/lib/rate-limit';
import { loginSchema, parseJsonBody } from '@/lib/validation';

export async function GET() {
  const session = await getSession();
  return NextResponse.json({ isLoggedIn: Boolean(session.isLoggedIn) });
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
  const session = await getSession();
  session.isLoggedIn = true;
  await session.save();
  return NextResponse.json({ success: true });
}

export async function DELETE() {
  const session = await getSession();
  session.destroy();
  return NextResponse.json({ success: true });
}
