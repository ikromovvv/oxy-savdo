import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/adminAuth';
import { queryCatalog } from '@/lib/skinportFeed';
import { cleanMedia, readMusic, saveMusic } from '@/lib/musicMedia';

export const dynamic = 'force-dynamic';

// GET — katalogdagi musiqa kitlari va yuklanganlari. POST {name, url} — saqlash (url bo'sh bo'lsa o'chirish).
export async function GET() {
  if (!isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const media = await readMusic();
  let names = [];
  try {
    for (let page = 1; page <= 10; page++) {
      const { items } = await queryCatalog({ weaponType: 'music', page, limit: 120 });
      names.push(...items.map((i) => i.name));
      if (items.length < 120) break;
    }
  } catch (e) {
    console.error('[admin/music]', e.message);
  }
  // katalogdan vaqtincha chiqib ketgan, lekin yuklangan kitlar ham ko'rinsin
  names = [...new Set([...names, ...Object.keys(media)])].sort((a, b) => a.localeCompare(b));
  return NextResponse.json({ names, media });
}

export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { name, url } = await req.json().catch(() => ({}));
  if (!name || typeof name !== 'string' || name.length > 200) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  const value = url ? cleanMedia(url) : '';
  if (value === null) return NextResponse.json({ error: "Havola YouTube'niki emas" }, { status: 400 });
  try {
    return NextResponse.json({ media: await saveMusic(name, value) });
  } catch (e) {
    console.error('[admin/music]', e.message);
    return NextResponse.json({ error: "Saqlab bo'lmadi" }, { status: 500 });
  }
}
