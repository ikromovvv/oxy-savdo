// Qisqa videolar (<=15 MB) bo'laklab saqlanadi: Vercel so'rov chegarasi va Upstash sababli bitta bo'lak 512 KB.
import { promises as fs } from 'fs';
import path from 'path';
import { kvEnabled, kvCmd } from './kv';

export const CHUNK = 512 * 1024;
export const MAX_VIDEO = 15 * 1024 * 1024;
export const validVideoId = (s) => /^[a-f0-9]{16}$/.test(String(s || ''));
const dir = (id) => path.join(process.cwd(), 'data', 'video', id);

export async function putPart(id, part, value) {
  if (kvEnabled) return void (await kvCmd(['SET', `oxy:video:${id}:${part}`, value]));
  await fs.mkdir(dir(id), { recursive: true });
  await fs.writeFile(path.join(dir(id), String(part)), value, 'utf8');
}

export async function getPart(id, part) {
  try {
    return kvEnabled ? await kvCmd(['GET', `oxy:video:${id}:${part}`]) : await fs.readFile(path.join(dir(id), String(part)), 'utf8');
  } catch {
    return null;
  }
}
