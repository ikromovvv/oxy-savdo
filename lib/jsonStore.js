// Kichik JSON hujjatlar: KV bo'lsa "oxy:<nom>", aks holda data/<nom>.json (lokal).
import { promises as fs } from 'fs';
import path from 'path';
import { kvEnabled, kvGet, kvSet } from './kv';

const file = (name) => path.join(process.cwd(), 'data', `${name}.json`);

export async function readDoc(name, fallback) {
  try {
    const raw = kvEnabled ? await kvGet(`oxy:${name}`) : await fs.readFile(file(name), 'utf8');
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    if (e?.code !== 'ENOENT') console.error(`[doc:${name}]`, e.message);
    return fallback;
  }
}

export async function writeDoc(name, value) {
  if (kvEnabled) return void (await kvSet(`oxy:${name}`, JSON.stringify(value)));
  await fs.mkdir(path.dirname(file(name)), { recursive: true });
  await fs.writeFile(file(name), JSON.stringify(value, null, 2), 'utf8');
}
