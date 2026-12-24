import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/adminAuth';
import { CHUNK, MAX_VIDEO, putPart, validVideoId } from '@/lib/videoStore';

export const dynamic = 'force-dynamic';

// POST /api/admin/video?id=<hex16>&i=<bo'lak>&size=<jami bayt>&type=video/mp4  (tanasi: xom bayt)
export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const id = q.get('id');
  const i = Number(q.get('i'));
  const size = Number(q.get('size'));
  const type = q.get('type');
  if (!validVideoId(id) || !['video/mp4', 'video/webm', 'audio/mpeg', 'audio/mp4'].includes(type) || !(size > 0 && size <= MAX_VIDEO) || !Number.isInteger(i) || i < 0 || i * CHUNK >= size) {
    return NextResponse.json({ error: "Faqat MP3, MP4 yoki WebM, 15 MB gacha" }, { status: 400 });
  }
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length !== Math.min(CHUNK, size - i * CHUNK)) return NextResponse.json({ error: "Bo'lak hajmi noto'g'ri" }, { status: 400 });
  try {
    await putPart(id, i, buf.toString('base64'));
    await putPart(id, 'meta', JSON.stringify({ size, type }));
  } catch (e) {
    console.error('[admin/video]', e.message);
    return NextResponse.json({ error: "Videoni saqlab bo'lmadi" }, { status: 502 });
  }
  return NextResponse.json({ ok: true, url: `/api/video/${id}` });
}
