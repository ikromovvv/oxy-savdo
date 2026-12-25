import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/adminAuth';
import { addMessage, deleteMessage, deleteMessages, deleteThreads, getMessages, listThreads, MAX_TEXT, MAX_IMG_BYTES, isJpeg, saveImage } from '@/lib/chatStore';

export const dynamic = 'force-dynamic';

// Chat — faqat to'liq admin (suhbatlarda shaxsiy ma'lumotlar bor)

// GET /api/admin/chats                      -> suhbatlar ro'yxati + o'qilmaganlar soni
// GET /api/admin/chats?steamid=..&after=..  -> bitta suhbat xabarlari (o'qilgan deb belgilanadi)
export async function GET(req) {
  if (!isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const url = new URL(req.url);
    const steamid = url.searchParams.get('steamid');
    if (steamid) {
      const after = Number(url.searchParams.get('after')) || 0;
      const { messages, ids, meta } = await getMessages(steamid, { after, side: 'admin', markRead: true });
      return NextResponse.json({ ok: true, messages, ids, meta });
    }
    const threads = await listThreads();
    const unread = threads.reduce((a, t) => a + (t.unreadAdmin || 0), 0);
    return NextResponse.json({ ok: true, threads, unread });
  } catch (e) {
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}

// DELETE /api/admin/chats?steamid=..&id=.. — istalgan xabarni o'chirish
export async function DELETE(req) {
  if (!isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const q = new URL(req.url).searchParams;
  // tanlab o'chirish: { steamids: [] } — suhbatlar, yoki { steamid, ids: [] } — xabarlar
  if (!q.get('steamid')) {
    const body = await req.json().catch(() => ({}));
    if (Array.isArray(body.steamids) && body.steamids.length && body.steamids.length <= 200) {
      return NextResponse.json({ ok: true, deleted: await deleteThreads(body.steamids.map(String)) });
    }
    if (Array.isArray(body.ids) && body.ids.length && body.ids.length <= 300) {
      return NextResponse.json({ ok: true, count: await deleteMessages(String(body.steamid), body.ids.map(String)) });
    }
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }
  const ok = await deleteMessage(String(q.get('steamid')), q.get('id'));
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}

// POST /api/admin/chats { steamid, text, image? } — admin javobi (image: JPEG data URL)
export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const { steamid, text, image } = await req.json();
    const t = String(text || '').trim();
    if (!/^\d{17}$/.test(String(steamid || '')) || (!t && !image) || t.length > MAX_TEXT) {
      return NextResponse.json({ error: 'invalid' }, { status: 400 });
    }
    let img;
    if (image) {
      const buf = Buffer.from(String(image).replace(/^data:image\/jpeg;base64,/, ''), 'base64');
      if (buf.length > MAX_IMG_BYTES || !isJpeg(buf)) return NextResponse.json({ error: 'bad_image' }, { status: 400 });
      img = await saveImage(String(steamid), buf); // egasi — suhbatdagi mijoz, shunda u ko'ra oladi
    }
    const { message } = await addMessage({ steamid: String(steamid) }, { from: 'admin', text: t, img });
    return NextResponse.json({ ok: true, message });
  } catch (e) {
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}
