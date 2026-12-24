// Bosqichli rozigrish yaratish holati va avto yakunlash jadvali. KV bo'lmasa (lokal) — xotirada.
import { kvEnabled, kvGet, kvSet, kvSetNx, kvDel } from './kv';

const mem = new Map();

export async function readValue(key) {
  if (!kvEnabled) return mem.get(key) ?? null;
  const raw = await kvGet(key);
  return raw ? JSON.parse(raw) : null;
}
export async function writeValue(key, value) {
  if (value == null) return kvEnabled ? kvDel(key) : mem.delete(key);
  return kvEnabled ? kvSet(key, JSON.stringify(value)) : mem.set(key, value);
}
// true = qulf olindi (bir vaqtda ikki marta g'olib tanlanmasin)
export async function takeLock(key, ttlSeconds) {
  if (kvEnabled) return kvSetNx(key, '1', ttlSeconds);
  if (mem.has(key)) return false;
  mem.set(key, 1);
  return true;
}
