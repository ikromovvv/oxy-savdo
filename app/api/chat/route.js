import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySessionToken, SESSION_COOKIE } from '@/lib/session';
import { addMessage, getMessages, notifyAdmin, MAX_TEXT } from '@/lib/chatStore';
import { rateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const me = () => {
  const s = verifySessionToken(cookies().get(SESSION_COOKIE)?.value);
  return s?.steamid ? s : null;
};

// GET /api/chat?after=<at>&open=1 — foydalanuvchining o'z suhbati.
// open=1 — chat oynasi ochiq: adminning xabarlari o'qilgan deb belgilanadi.
export async function GET(req) {
  const s = me();
  if (!s) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const after = Number(url.searchParams.get('after')) || 0;
  try {
    const { messages, unread } = await getMessages(String(s.steamid), {
      after,
      side: 'user',
      markRead: url.searchParams.get('open') === '1',
    });
    return NextResponse.json({ ok: true, messages, unread });
  } catch (e) {
    return NextResponse.json({ ok: false, error: 'failed' }, { status: 500 });
  }
}

// POST /api/chat { text }
export async function POST(req) {
  const s = me();
  if (!s) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });

  const rl = await rateLimit(`chat:${s.steamid}`, { limit: 20, windowSec: 60 });
  if (!rl.ok) return NextResponse.json({ ok: false, error: 'rate_limited' }, { status: 429 });

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });
  }
  const text = String(body?.text || '').trim();
  if (!text || text.length > MAX_TEXT) return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });

  try {
    const { message } = await addMessage(
      { steamid: String(s.steamid), name: s.name, avatar: s.avatar },
      { from: 'user', text }
    );
    // adminga Telegram xabari (bir suhbat uchun 5 daqiqada bir marta)
    notifyAdmin(`💬 Saytdan yangi xabar\n🎮 ${s.name || s.steamid}\n\n${text.slice(0, 300)}\n\nAdmin panel -> Chat`, {
      steamid: String(s.steamid),
    }).catch(() => {});
    return NextResponse.json({ ok: true, message });
  } catch (e) {
    return NextResponse.json({ ok: false, error: 'failed' }, { status: 500 });
  }
}
