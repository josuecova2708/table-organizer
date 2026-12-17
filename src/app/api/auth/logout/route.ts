import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';

/** Signs out of the account and leaves the demo (the whole session cookie is cleared). */
export async function POST() {
  const session = await getSession();
  session.destroy();
  return NextResponse.json({ success: true });
}
