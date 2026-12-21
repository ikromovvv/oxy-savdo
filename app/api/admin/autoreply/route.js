import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/adminAuth';
import { getAutoReplies, saveAutoReplies } from '@/lib/autoReplyStore';

export const dynamic = 'force-dynamic';

const forbidden = () => NextResponse.json({ error: 'unauthorized' }, { status: 401 });

export async function GET() {
  if (!isAdmin()) return forbidden();
  return NextResponse.json({ settings: await getAutoReplies() });
}

export async function PUT(req) {
  if (!isAdmin()) return forbidden();
  try {
    const { settings } = await req.json();
    if (!settings || typeof settings !== 'object') return NextResponse.json({ error: 'invalid' }, { status: 400 });
    return NextResponse.json({ settings: await saveAutoReplies(settings) });
  } catch (e) {
    console.error('[admin/autoreply]', e.message);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}
