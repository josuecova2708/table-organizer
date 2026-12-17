import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireDemoWorkspace } from '@/lib/auth';
import { layoutSchemaFor, parseJsonBody } from '@/lib/validation';
import { getLayout, saveLayout } from '@/lib/workspace-data';

/** The visitor's demo layout. Accounts use /api/events/[id]/layout. */
export async function GET() {
  const auth = await requireDemoWorkspace();
  if (auth.response) return auth.response;
  const { workspaceId } = auth.context;
  const mode = 'demo';

  try {
    const layout = await getLayout(prisma, workspaceId);
    return NextResponse.json({ ...layout, mode });
  } catch (error) {
    console.error('Error fetching layout:', error);
    return NextResponse.json({ error: 'Could not load the layout' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireDemoWorkspace();
  if (auth.response) return auth.response;
  const { workspaceId } = auth.context;

  const body = await parseJsonBody(request, layoutSchemaFor('demo'));
  if (body.issues) {
    return NextResponse.json({ error: 'Invalid layout', issues: body.issues }, { status: 400 });
  }

  try {
    await saveLayout(prisma, workspaceId, body.data);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error saving layout:', error);
    return NextResponse.json({ error: 'Could not save the layout' }, { status: 500 });
  }
}
