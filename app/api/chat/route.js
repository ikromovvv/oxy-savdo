import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySessionToken, SESSION_COOKIE } from '@/lib/session';
import { addMessage, deleteMessage, getMessages, notifyAdmin, notifyAdminPhoto, saveImage, isJpeg, MAX_TEXT, MAX_IMG_BYTES } from '@/lib/chatStore';
import { rateLimit } from '@/lib/rateLimit';
import { replyToUser } from '@/lib/autoReply';
import { getOrder } from '@/lib/orderStore';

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
    const { messages, ids, unread } = await getMessages(String(s.steamid), {
      after,
      side: 'user',
      markRead: url.searchParams.get('open') === '1',
    });
    // eski buyurtma xabarlarida skin ID'lari saqlanmagan — buyurtmadan olib, skin sahifasiga havola qilamiz
    for (const m of messages) {
      if (m.kind !== 'order' || m.items || !m.ref) continue;
      try {
        const order = await getOrder(m.ref);
        if (order && String(order.steam?.steamid) === String(s.steamid)) {
          m.items = (order.items || []).map((i) => ({ id: i.id, kind: i.kind, name: i.name }));
        }
      } catch {}
    }
    return NextResponse.json({ ok: true, messages, ids, unread });
  } catch (e) {
    return NextResponse.json({ ok: false, error: 'failed' }, { status: 500 });
  }
}

// DELETE /api/chat?id=<xabar> — faqat o'z xabari
export async function DELETE(req) {
  const s = me();
  if (!s) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  const ok = await deleteMessage(String(s.steamid), new URL(req.url).searchParams.get('id'), { ownOnly: true });
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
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
  if (text.length > MAX_TEXT) return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });

  // rasm (to'lov cheki): brauzer JPEG'ga siqib base64 qilib yuboradi
  let imgBuf = null;
  if (body?.image) {
    const rlImg = await rateLimit(`chatimg:${s.steamid}`, { limit: 6, windowSec: 60 });
    if (!rlImg.ok) return NextResponse.json({ ok: false, error: 'rate_limited' }, { status: 429 });
    const b64 = String(body.image).replace(/^data:image\/jpeg;base64,/, '');
    if (!/^[A-Za-z0-9+/=]+$/.test(b64) || b64.length > Math.ceil((MAX_IMG_BYTES * 4) / 3) + 8) {
      return NextResponse.json({ ok: false, error: 'bad_image' }, { status: 400 });
    }
    imgBuf = Buffer.from(b64, 'base64');
    if (imgBuf.length > MAX_IMG_BYTES || !isJpeg(imgBuf)) {
      return NextResponse.json({ ok: false, error: 'bad_image' }, { status: 400 });
    }
  }
  if (!text && !imgBuf) return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });

  try {
    const img = imgBuf ? await saveImage(String(s.steamid), imgBuf) : undefined;
    const { message } = await addMessage(
      { steamid: String(s.steamid), name: s.name, avatar: s.avatar },
      { from: 'user', text, img }
    );
    // adminga Telegram xabari: matn — bir suhbat uchun 5 daqiqada bir marta, rasm (chek) — har doim
    if (imgBuf) {
      const caption =
        `🧾 Saytdagi chatdan rasm (to'lov cheki?)\n🎮 ${s.name || s.steamid}` +
        (text ? `\n\n${text.slice(0, 300)}` : '') +
        `\n\nAdmin panel -> Chat`;
      notifyAdminPhoto(imgBuf, caption).catch(() => {});
    } else {
      notifyAdmin(`💬 Saytdan yangi xabar\n🎮 ${s.name || s.steamid}\n\n${text.slice(0, 300)}\n\nAdmin panel -> Chat`, {
        steamid: String(s.steamid),
      }).catch(() => {});
    }
    await replyToUser({ steamid: String(s.steamid), name: s.name, avatar: s.avatar }, text).catch(() => {});
    return NextResponse.json({ ok: true, message });
  } catch (e) {
    return NextResponse.json({ ok: false, error: 'failed' }, { status: 500 });
  }
}
