// Skin SOTISH arizalari — saqlash qatlami.
//
// /api/sell har bir arizani shu yerga yozadi (Telegram'ga yuborilishidan tashqari),
// admin panel "Sotish arizalari" sahifasi shu ro'yxatni ko'rsatadi.
//
// - Vercel KV ulangan bo'lsa  -> "oxy:sells" kalitida (JSON ro'yxat, eng yangisi birinchi)
// - Aks holda (lokal)         -> data/sells.json
//
// Ariza = foydalanuvchi "sotaman" degan so'rov. Skin avtomatik qabul qilinmaydi va
// balansga pul avtomatik TUSHMAYDI: admin skinni olgach "To'landi" qiladi
// (balans usulida — shu tugma balansga so'mda tushiradi).

import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';
import { kvEnabled, kvGet, kvSet } from './kv';

const KEY = 'oxy:sells';
const LOCAL_FILE = path.join(process.cwd(), 'data', 'sells.json');
const MAX = 1000;

export const SELL_STATUSES = ['new', 'accepted', 'paid', 'rejected'];

async function readAll() {
  try {
    if (kvEnabled) {
      const raw = await kvGet(KEY);
      if (!raw) return [];
      const list = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return Array.isArray(list) ? list : [];
    }
    const raw = await fs.readFile(LOCAL_FILE, 'utf8');
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch (e) {
    if (e.code !== 'ENOENT') console.error('[sellStore] read xato:', e.message);
    return [];
  }
}

async function writeAll(list) {
  const trimmed = list.slice(0, MAX);
  if (kvEnabled) {
    await kvSet(KEY, trimmed);
    return;
  }
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, JSON.stringify(trimmed, null, 2), 'utf8');
}

export async function listSells() {
  return readAll();
}

export async function getSell(id) {
  return (await readAll()).find((s) => s.id === id) || null;
}

export async function createSell(data) {
  const list = await readAll();
  const sell = {
    id: `S${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    createdAt: Date.now(),
    status: 'new',
    history: [{ at: Date.now(), status: 'new', by: 'user' }],
    ...data,
  };
  list.unshift(sell);
  await writeAll(list);
  return sell;
}

// Muzlatilgan puli hali chiqarilmagan ariza o'chirilmaydi — aks holda pulni chiqaradigan tugma ham yo'qoladi
export const isLocked = (s) => Boolean(s?.credited?.frozen && !s.released);

export async function deleteSells(ids) {
  const wanted = new Set(ids);
  const list = await readAll();
  const gone = list.filter((s) => wanted.has(s.id) && !isLocked(s));
  if (gone.length) {
    const removed = new Set(gone.map((s) => s.id));
    await writeAll(list.filter((s) => !removed.has(s.id)));
  }
  return { deleted: gone.map((s) => s.id), locked: list.filter((s) => wanted.has(s.id) && isLocked(s)).map((s) => s.id) };
}

export async function updateSell(id, patch, by = 'admin') {
  const list = await readAll();
  const i = list.findIndex((s) => s.id === id);
  if (i < 0) return null;
  const prev = list[i];
  const next = { ...prev, ...patch, updatedAt: Date.now() };
  if (patch.status && patch.status !== prev.status) {
    next.history = [...(prev.history || []), { at: Date.now(), status: patch.status, by }];
  }
  list[i] = next;
  await writeAll(list);
  return next;
}
