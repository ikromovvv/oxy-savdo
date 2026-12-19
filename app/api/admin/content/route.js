import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/adminAuth';
import { CONTENT } from '@/lib/content';
import { writeDoc } from '@/lib/jsonStore';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { key, data } = await req.json().catch(() => ({}));
  if (!Object.hasOwn(CONTENT, key || '')) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  const clean = CONTENT[key](data);
  try {
    await writeDoc(`content:${key}`, clean);
  } catch (e) {
    console.error('[admin/content]', e.message);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, data: clean });
}
