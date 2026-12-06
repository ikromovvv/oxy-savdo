import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/adminAuth';
import { addMessage, getMessages, listThreads, MAX_TEXT } from '@/lib/chatStore';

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
      const { messages, meta } = await getMessages(steamid, { after, side: 'admin', markRead: true });
      return NextResponse.json({ ok: true, messages, meta });
    }
    const threads = await listThreads();
    const unread = threads.reduce((a, t) => a + (t.unreadAdmin || 0), 0);
    return NextResponse.json({ ok: true, threads, unread });
  } catch (e) {
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}

// POST /api/admin/chats { steamid, text } — admin javobi
export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const { steamid, text } = await req.json();
    const t = String(text || '').trim();
    if (!/^\d{17}$/.test(String(steamid || '')) || !t || t.length > MAX_TEXT) {
      return NextResponse.json({ error: 'invalid' }, { status: 400 });
    }
    const { message } = await addMessage({ steamid: String(steamid) }, { from: 'admin', text: t });
    return NextResponse.json({ ok: true, message });
  } catch (e) {
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}
