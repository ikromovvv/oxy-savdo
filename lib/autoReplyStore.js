// Admin sozlaydigan avtomatik javoblar (KV yoki data/autoreply.json).
import { promises as fs } from 'fs';
import path from 'path';
import { kvEnabled, kvGet, kvSet } from './kv';

const KEY = 'oxy:autoreply';
const file = () => path.join(process.cwd(), 'data', 'autoreply.json');

export const DEFAULTS = {
  greeting: { on: true, text: 'Assalomu alaykum! Xabaringiz adminga yetdi, tez orada javob beramiz. Ishonchingiz uchun rahmat!' },
  order: { on: true, text: "Assalomu alaykum! Buyurtmangiz adminga yuborildi. Ishonchingiz uchun rahmat! To'lov tartibini shu chatda yozamiz — boshqa odamga pul o'tkazmang." },
  sell: { on: true, text: 'Assalomu alaykum! Arizangiz adminga yuborildi. Ishonchingiz uchun rahmat! Admin javob bermaguncha hech kimga skin yubormang.' },
  rules: [],
};

const clip = (v, n) => String(v ?? '').trim().slice(0, n);

export function cleanSettings(input) {
  const out = {};
  for (const k of ['greeting', 'order', 'sell']) {
    const v = input?.[k];
    out[k] = { on: v?.on !== false, text: clip(v?.text, 1000) || DEFAULTS[k].text };
  }
  out.rules = (Array.isArray(input?.rules) ? input.rules : [])
    .map((r, i) => ({ id: clip(r?.id, 40) || `r${Date.now()}${i}`, cmd: clip(r?.cmd, 30).toLowerCase().replace(/[\s/]+/g, ''), keywords: clip(r?.keywords, 300), text: clip(r?.text, 1000) }))
    .filter((r) => r.text)
    .slice(0, 50);
  return out;
}

export async function getAutoReplies() {
  try {
    const raw = kvEnabled ? await kvGet(KEY) : await fs.readFile(file(), 'utf8');
    if (raw) return cleanSettings(typeof raw === 'string' ? JSON.parse(raw) : raw);
  } catch {}
  return cleanSettings(DEFAULTS);
}

export async function saveAutoReplies(input) {
  const data = cleanSettings(input);
  if (kvEnabled) await kvSet(KEY, data);
  else {
    await fs.mkdir(path.dirname(file()), { recursive: true });
    await fs.writeFile(file(), JSON.stringify(data, null, 2), 'utf8');
  }
  return data;
}

// Kalit so'z so'z boshidan qidiriladi: "narx" -> "narxi" ham topiladi. Apostrof turlari birxillashtiriladi.
const norm = (s) => String(s || '').toLowerCase().replace(/[ʻʼ’‘`´]/g, "'");

export function matchRule(rules, text) {
  const t = norm(text);
  if (!t) return null;
  return (
    rules.find((r) =>
      norm(r.keywords)
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
        .some((k) => new RegExp(`(^|[^\\p{L}\\p{N}])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(t))
    ) || null
  );
}
