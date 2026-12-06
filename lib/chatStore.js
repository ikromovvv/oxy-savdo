// Sayt ichidagi onlayn chat: foydalanuvchi (Steam akkaunti) <-> admin.
//
// Har bir foydalanuvchining bitta suhbati bor (kalit — steamid).
// - Vercel KV (Upstash) bo'lsa: xabarlar ro'yxati "oxy:chat:m:<steamid>" (RPUSH/LRANGE),
//   suhbat ma'lumotlari "oxy:chat:t" hash'ida.
// - Aks holda (lokal): data/chat.json.
//
// Xabar: { id, at, from: 'user' | 'admin' | 'system', text, kind?, ref? }
//   kind 'sell' — sotish arizasi haqidagi avtomatik xabar (ref = ariza ID).

import { promises as fs } from 'fs';
import path from 'path';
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
  return { messages: all.filter((m) => m.at > after), unread: markRead ? 0 : unread, meta };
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
export async function addMessage(user, { from, text, kind, ref }) {
  const steamid = String(user.steamid);
  if (!validId(steamid)) throw new Error('bad_steamid');
  const clean = String(text || '').replace(/\s+\n/g, '\n').trim().slice(0, MAX_TEXT);
  if (!clean) throw new Error('empty');

  const prev = await getMeta(steamid);
  const at = Math.max(Date.now(), (prev?.lastAt || 0) + 1); // har doim o'suvchi (poll uchun)
  const message = { id: `${at}${Math.random().toString(36).slice(2, 6)}`, at, from, text: clean };
  if (kind) message.kind = kind;
  if (ref) message.ref = String(ref).slice(0, 40);

  const meta = {
    steamid,
    name: user.name || prev?.name || '',
    avatar: user.avatar || prev?.avatar || '',
    lastAt: at,
    updatedAt: at,
    last: clean.slice(0, 120),
    lastFrom: from,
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
