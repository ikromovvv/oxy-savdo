import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/adminAuth';
import { composeSkinPost } from '@/lib/channelPost';
import { parsePost } from '@/lib/tgParse';
import { upsertPosts } from '@/lib/tgStore';
import { TG_CHANNEL } from '@/lib/tgSync';
import { getLisListings } from '@/lib/lisListings';

export const dynamic = 'force-dynamic';

const MAX_PHOTOS = 3;
const MAX_PHOTO = 1.4 * 1024 * 1024; // brauzer siqib yuboradi; Vercel so'rov chegarasi 4.5 MB

async function telegram(method, form) {
  const res = await fetch(`https://api.telegram.org/bot${process.env.GIVEAWAY_BOT_TOKEN}/${method}`, {
    method: 'POST', body: form, cache: 'no-store', signal: AbortSignal.timeout(30000),
  });
  const d = await res.json().catch(() => ({}));
  if (!d.ok) throw new Error(d.description || `telegram_${res.status}`);
  return d.result;
}

// GET ?name=<to'liq nom> — eng arzon nusxaning float qiymati va 3D uchun inspect havolasi
export async function GET(req) {
  if (!isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const name = (new URL(req.url).searchParams.get('name') || '').slice(0, 200);
  const list = name ? await getLisListings(name, { limit: 1 }).catch(() => []) : [];
  return NextResponse.json({ float: list[0]?.floatValue ?? null, inspect: list[0]?.inspectLink ?? null });
}

// POST (FormData): name, stattrak, quality, float, qty, price, unban, admin, photo (0–3 ta)
export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!process.env.GIVEAWAY_BOT_TOKEN) return NextResponse.json({ error: 'Bot tokeni sozlanmagan' }, { status: 503 });
  const body = await req.formData().catch(() => null);
  if (!body) return NextResponse.json({ error: "Ma'lumot kelmadi" }, { status: 400 });

  const input = Object.fromEntries(['name', 'quality', 'float', 'qty', 'price', 'unban', 'admin', 'plain'].map((k) => [k, body.get(k)]));
  input.stattrak = body.get('stattrak') === '1';
  const post = composeSkinPost(input);
  if (post.error) return NextResponse.json({ error: post.error }, { status: 400 });

  const photos = body.getAll('photo').filter((f) => typeof f?.arrayBuffer === 'function');
  if (photos.length > MAX_PHOTOS || photos.some((f) => f.size > MAX_PHOTO || !String(f.type).startsWith('image/'))) {
    return NextResponse.json({ error: '3 tagacha rasm, har biri 1.4 MB gacha' }, { status: 400 });
  }

  const chat = `@${TG_CHANNEL}`;
  const form = new FormData();
  form.append('chat_id', chat);
  let sent;
  try {
    if (photos.length > 1) {
      form.append('media', JSON.stringify(photos.map((_, i) => ({ type: 'photo', media: `attach://p${i}`, ...(i === 0 ? { caption: post.html, parse_mode: 'HTML' } : {}) }))));
      photos.forEach((f, i) => form.append(`p${i}`, f, `skin${i}.jpg`));
      sent = (await telegram('sendMediaGroup', form))[0];
    } else if (photos.length === 1) {
      form.append('photo', photos[0], 'skin.jpg');
      form.append('caption', post.html);
      form.append('parse_mode', 'HTML');
      sent = await telegram('sendPhoto', form);
    } else {
      form.append('text', post.html);
      form.append('parse_mode', 'HTML');
      sent = await telegram('sendMessage', form);
    }
  } catch (e) {
    console.error('[admin/tg-post]', e.message);
    return NextResponse.json({ error: `Telegram qabul qilmadi: ${e.message}` }, { status: 502 });
  }

  // saytda darhol ko'rinsin (rasm keyin kanal sinxronidan keladi). Saqlanmasa ham post chiqib bo'lgan.
  const parsed = parsePost(post.text);
  if (parsed) {
    await upsertPosts([{
      id: `${TG_CHANNEL}/${sent.message_id}`, channel: TG_CHANNEL, msgId: sent.message_id, postedAt: Date.now(),
      rawText: post.text, ...parsed, imageUrl: null, fileId: null, source: 'admin',
    }]).catch((e) => console.error('[admin/tg-post] saqlash:', e.message));
  }
  return NextResponse.json({ ok: true, link: `https://t.me/${TG_CHANNEL}/${sent.message_id}` });
}
