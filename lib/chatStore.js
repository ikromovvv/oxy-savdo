// Sayt ichidagi onlayn chat: foydalanuvchi (Steam akkaunti) <-> admin.
//
// Har bir foydalanuvchining bitta suhbati bor (kalit — steamid).
// - Vercel KV (Upstash) bo'lsa: xabarlar ro'yxati "oxy:chat:m:<steamid>" (RPUSH/LRANGE),
//   suhbat ma'lumotlari "oxy:chat:t" hash'ida.
// - Aks holda (lokal): data/chat.json.
//
// Xabar: { id, at, from: 'user' | 'admin' | 'system', text, kind?, ref? }
//   kind 'sell' — sotish arizasi haqidagi avtomatik xabar (ref = ariza ID).

import { USD_UZS } from './rate.js';
import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';
import { kvEnabled, kvCmd, kvSetNx } from './kv';

const LOCAL_FILE = path.join(process.cwd(), 'data', 'chat.json');
const THREADS = 'oxy:chat:t';
const msgKey = (id) => `oxy:chat:m:${id}`;
const MAX_MSGS = 300;
export const MAX_TEXT = 1000;

const validId = (s) => /^\d{17}$/.test(String(s || ''));

// ---------- lokal fayl (faqat ishlab chiqish) ----------
let _lock = Promise.resolve();
async function readLocal() {
  try {
    const d = JSON.parse(await fs.readFile(LOCAL_FILE, 'utf8'));
    return { threads: d.threads || {}, msgs: d.msgs || {} };
  } catch {
    return { threads: {}, msgs: {} };
  }
}
async function writeLocal(d) {
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, JSON.stringify(d, null, 2), 'utf8');
}
function withLocal(fn) {
  const run = async () => {
    const d = await readLocal();
    const r = await fn(d);
    await writeLocal(d);
    return r;
  };
  const p = _lock.then(run, run);
  _lock = p.catch(() => {});
  return p;
}

// ---------- umumiy ----------
async function getMeta(steamid) {
  if (!kvEnabled) return (await readLocal()).threads[steamid] || null;
  const raw = await kvCmd(['HGET', THREADS, steamid]);
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function listThreads() {
  let metas;
  if (kvEnabled) {
    const flat = (await kvCmd(['HGETALL', THREADS])) || [];
    metas = [];
    for (let i = 1; i < flat.length; i += 2) {
      try {
        metas.push(JSON.parse(flat[i]));
      } catch {}
    }
  } else {
    metas = Object.values((await readLocal()).threads);
  }
  return metas.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

// Eski sotish arizasi xabarlari dollarda saqlangan — o'qishda so'mga o'giramiz.
export function inSom(m, rate = USD_UZS) {
  if (m?.kind !== 'sell' || !m.text?.includes('$')) return m;
  const text = m.text
    .replace(/\$(\d+(?:\.\d+)?)/g, (_, v) => `${Math.round(v * rate).toLocaleString('ru-RU')} so'm`)
    // eski uzun xabarlar oxiri kesilib qolgan: "(Ba"
    .replace(/\s*\([^()\n]*$/, '');
  return { ...m, text };
}

// -> { messages (after dan keyingilari), unread } — side: 'user' yoki 'admin' (kim o'qiyapti)
export async function getMessages(steamid, { after = 0, side = 'user', markRead = false } = {}) {
  if (!validId(steamid)) return { messages: [], unread: 0 };
  let all;
  if (kvEnabled) {
    const rows = (await kvCmd(['LRANGE', msgKey(steamid), -MAX_MSGS, -1])) || [];
    all = rows
      .map((r) => {
        try {
          return JSON.parse(r);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  } else {
    all = (await readLocal()).msgs[steamid] || [];
  }
  const meta = await getMeta(steamid);
  const field = side === 'admin' ? 'unreadAdmin' : 'unreadUser';
  const unread = meta?.[field] || 0;
  if (markRead && unread > 0) await setUnread(steamid, field, 0);
  // ids — hozir mavjud barcha xabarlar: o'chirilganlarini ochiq oynalar ham olib tashlaydi
  return { messages: all.filter((m) => m.at > after).map((m) => inSom(m)), ids: all.map((m) => m.id), unread: markRead ? 0 : unread, meta };
}

async function setUnread(steamid, field, value) {
  if (!kvEnabled) {
    await withLocal((d) => {
      if (d.threads[steamid]) d.threads[steamid][field] = value;
    });
    return;
  }
  const meta = await getMeta(steamid);
  if (!meta) return;
  meta[field] = value;
  await kvCmd(['HSET', THREADS, steamid, JSON.stringify(meta)]);
}

// Xabar qo'shadi. user: { steamid, name, avatar }. -> { message, firstInBurst }
export async function addMessage(user, { from, text, kind, ref, img, items }) {
  const steamid = String(user.steamid);
  if (!validId(steamid)) throw new Error('bad_steamid');
  const clean = String(text || '').replace(/\s+\n/g, '\n').trim().slice(0, MAX_TEXT);
  if (!clean && !img) throw new Error('empty');

  const prev = await getMeta(steamid);
  const at = Math.max(Date.now(), (prev?.lastAt || 0) + 1); // har doim o'suvchi (poll uchun)
  const message = { id: `${at}${Math.random().toString(36).slice(2, 6)}`, at, from, text: clean };
  if (img) message.img = String(img);
  if (Array.isArray(items) && items.length) {
    // buyurtma bandlari: chatda skin nomi bosilganda sahifasiga o'tish uchun
    message.items = items.slice(0, 40).map((i) => ({
      id: String(i.id || '').slice(0, 120),
      kind: i.kind === 'tgskin' ? 'tgskin' : i.kind === 'skin' ? 'skin' : 'product',
      name: String(i.name || '').slice(0, 120),
      image: /^(https:\/\/|\/(?!\/))/.test(i.image || '') ? String(i.image).slice(0, 500) : '',
    }));
  }
  if (kind) message.kind = kind;
  if (ref) message.ref = String(ref).slice(0, 40);

  const meta = {
    steamid,
    name: user.name || prev?.name || '',
    avatar: user.avatar || prev?.avatar || '',
    lastAt: at,
    updatedAt: at,
    last: clean ? clean.slice(0, 120) : '📷 Rasm',
    lastFrom: from,
    // javob kutyaptimi: mijoz/tizim xabari — ha, admin o'zi yozsa — yo'q, avto javob o'zgartirmaydi
    needsReply: kind === 'auto' ? Boolean(prev?.needsReply) : from !== 'admin',
    unreadAdmin: (prev?.unreadAdmin || 0) + (from === 'admin' ? 0 : 1),
    unreadUser: from === 'admin' ? (prev?.unreadUser || 0) + 1 : prev?.unreadUser || 0,
    hasSell: prev?.hasSell || kind === 'sell',
    hasOrder: prev?.hasOrder || kind === 'order' || kind === 'paid',
  };

  if (kvEnabled) {
    await kvCmd(['RPUSH', msgKey(steamid), JSON.stringify(message)]);
    await kvCmd(['LTRIM', msgKey(steamid), -MAX_MSGS, -1]);
    await kvCmd(['HSET', THREADS, steamid, JSON.stringify(meta)]);
  } else {
    await withLocal((d) => {
      d.msgs[steamid] = [...(d.msgs[steamid] || []), message].slice(-MAX_MSGS);
      d.threads[steamid] = meta;
    });
  }
  return { message, meta };
}

// Bir suhbatdan bir nechta xabarni o'chiradi. ownOnly — foydalanuvchi faqat o'zi yozganini o'chira oladi.
// -> o'chirilganlar soni
export async function deleteMessages(steamid, ids, { ownOnly = false } = {}) {
  if (!validId(steamid)) return 0;
  const wanted = new Set(ids);
  const match = (m) => wanted.has(m.id) && (!ownOnly || m.from === 'user');
  let rest;
  let count = 0;
  if (kvEnabled) {
    const rows = (await kvCmd(['LRANGE', msgKey(steamid), 0, -1])) || [];
    const parsed = rows.map((r) => [r, JSON.parse(r)]);
    const hits = parsed.filter(([, m]) => match(m));
    for (const [raw] of hits) await kvCmd(['LREM', msgKey(steamid), 1, raw]);
    count = hits.length;
    rest = parsed.filter(([, m]) => !match(m)).map(([, m]) => m);
  } else {
    await withLocal((d) => {
      const list = d.msgs[steamid] || [];
      rest = list.filter((m) => !match(m));
      count = list.length - rest.length;
      if (count) d.msgs[steamid] = rest;
    });
  }
  if (!count) return 0;
  // ro'yxatdagi oxirgi xabar ko'rinishini yangilaymiz
  const meta = await getMeta(steamid);
  if (meta) {
    const last = rest[rest.length - 1];
    meta.last = last ? (last.text ? last.text.slice(0, 120) : '📷 Rasm') : '';
    meta.lastFrom = last?.from || 'system';
    if (kvEnabled) await kvCmd(['HSET', THREADS, steamid, JSON.stringify(meta)]);
    else await withLocal((d) => void (d.threads[steamid] = meta));
  }
  return count;
}

export async function deleteMessage(steamid, id, opts) {
  return (await deleteMessages(steamid, [id], opts)) > 0;
}

// Suhbatlarni butunlay o'chiradi (xabarlari bilan). Foydalanuvchiga hech narsa yuborilmaydi.
export async function deleteThreads(steamids) {
  const ids = steamids.filter(validId);
  if (!ids.length) return [];
  if (kvEnabled) {
    for (const id of ids) {
      await kvCmd(['DEL', msgKey(id)]);
      await kvCmd(['HDEL', THREADS, id]);
    }
  } else {
    await withLocal((d) => {
      for (const id of ids) {
        delete d.msgs[id];
        delete d.threads[id];
      }
    });
  }
  return ids;
}

// Adminga bildirishnoma (Telegram) — bir suhbat uchun 5 daqiqada bir martadan ko'p emas.
// force=true (masalan sotish arizasi) — har doim yuboradi.
const _mem = new Map();
export async function notifyAdmin(text, { steamid, force = false } = {}) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return 'off';
  if (!force && steamid) {
    let first = true;
    if (kvEnabled) {
      try {
        first = await kvSetNx(`oxy:chat:notify:${steamid}`, '1', 300);
      } catch {
        first = true;
      }
    } else {
      const last = _mem.get(steamid) || 0;
      first = Date.now() - last > 300000;
      if (first) _mem.set(steamid, Date.now());
    }
    if (!first) return 'throttled';
  }
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }),
    });
    return r.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

// ---------- rasmlar (to'lov cheki) ----------
// Mijoz brauzerda JPEG'ga siqib yuboradi (<=~600KB). KV'da 45 kun saqlanadi, lokalda data/chat-img/.
const IMG_TTL = 60 * 60 * 24 * 45;
export const MAX_IMG_BYTES = 700 * 1024;
const imgKey = (id) => `oxy:chat:img:${id}`;
const imgFile = (id) => path.join(process.cwd(), 'data', 'chat-img', `${id}.json`);
export const validImgId = (id) => /^[a-f0-9]{18}$/.test(String(id || ''));

// JPEG ekanini baytlardan tekshiradi (FF D8 FF)
export const isJpeg = (buf) => buf?.length > 4 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;

export async function saveImage(steamid, buf) {
  const id = crypto.randomBytes(9).toString('hex');
  const rec = JSON.stringify({ steamid: String(steamid), b64: buf.toString('base64') });
  if (kvEnabled) {
    await kvCmd(['SET', imgKey(id), rec, 'EX', String(IMG_TTL)]);
  } else {
    await fs.mkdir(path.dirname(imgFile(id)), { recursive: true });
    await fs.writeFile(imgFile(id), rec, 'utf8');
  }
  return id;
}

// -> { steamid, buf } | null
export async function loadImage(id) {
  if (!validImgId(id)) return null;
  try {
    const raw = kvEnabled ? await kvCmd(['GET', imgKey(id)]) : await fs.readFile(imgFile(id), 'utf8');
    if (!raw) return null;
    const rec = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return { steamid: String(rec.steamid), buf: Buffer.from(rec.b64, 'base64') };
  } catch {
    return null;
  }
}

// Adminga Telegram'ga RASM yuboradi (to'lov cheki). Har doim yuboriladi (throttle yo'q).
export async function notifyAdminPhoto(buf, caption) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return 'off';
  try {
    const form = new FormData();
    form.append('chat_id', chat);
    form.append('caption', String(caption || '').slice(0, 900));
    form.append('photo', new Blob([buf], { type: 'image/jpeg' }), 'chek.jpg');
    const r = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, { method: 'POST', body: form });
    return r.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}
