import { NextResponse } from 'next/server';
import { CONTENT } from '@/lib/content';
import { readDoc } from '@/lib/jsonStore';

export const dynamic = 'force-dynamic';

// GET /api/content?key=earn|ad — data: null bo'lsa sayt standart matnni ko'rsatadi
export async function GET(req) {
  const key = new URL(req.url).searchParams.get('key');
  if (!Object.hasOwn(CONTENT, key || '')) return NextResponse.json({ data: null }, { status: 400 });
  return NextResponse.json({ data: await readDoc(`content:${key}`, null) });
}
