// Skin bo'lmagan buyumlar (stiker, nashivka, graffiti, musiqa kiti, brelok, keys, kapsula, ...) rasmi.
// Manba: CSGO-API. Fayllar katta (stikerlar ~3 MB), shuning uchun faqat kerakli fayl yuklanadi va 6 soat keshlanadi.
const BASE = 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en';
const TTL = 6 * 60 * 60 * 1000;
const WAIT_MS = 4000;
const key = (n) => String(n || '').replace(/^StatTrak™ /, '').replace(/\s+/g, ' ').trim().toLowerCase();

const cache = new Map(); // fayl -> { map, ts }
const inflight = new Map();

async function loadFile(file) {
  const hit = cache.get(file);
  if (hit && Date.now() - hit.ts < TTL) return hit.map;
  if (!inflight.has(file)) {
    inflight.set(
      file,
      (async () => {
        const res = await fetch(`${BASE}/${file}.json`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`extra_images_${file}_${res.status}`);
        const map = new Map();
        for (const it of await res.json()) {
          const k = key(it.market_hash_name || it.name);
          if (k && it.image && !map.has(k)) map.set(k, { image: it.image, rarity: it.rarity?.name || null, rarityColor: it.rarity?.color || null });
        }
        cache.set(file, { map, ts: Date.now() });
        return map;
      })().finally(() => inflight.delete(file))
    );
  }
  return inflight.get(file);
}

export function fileFor(name) {
  const n = String(name).replace(/^StatTrak™ /, '');
  if (/^Sticker \|/i.test(n)) return 'stickers';
  if (/^Patch \|/i.test(n)) return 'patches';
  if (/^(Sealed )?Graffiti \|/i.test(n)) return 'graffiti';
  if (/^Music Kit \|/i.test(n)) return 'music_kits';
  if (/^Charm \|/i.test(n)) return 'keychains';
  return 'crates'; // keys / kolleksiya buyumlari / asboblar — pastda qo'shimcha fayllar
}
const EXTRA = ['keys', 'collectibles', 'tools'];

// names -> { [name]: { image, rarity, rarityColor } } — topilmaganlari yo'q; sekin bo'lsa kutib o'tirmaydi
export async function getExtraMeta(names) {
  const wanted = new Map(); // fayl -> [nom]
  for (const n of names) {
    const f = fileFor(n);
    for (const file of f === 'crates' ? ['crates', ...EXTRA] : [f]) wanted.set(file, [...(wanted.get(file) || []), n]);
  }
  const out = {};
  await Promise.race([
    Promise.all([...wanted.keys()].map((f) => loadFile(f).catch(() => null))),
    new Promise((r) => setTimeout(r, WAIT_MS)),
  ]);
  for (const [file, list] of wanted) {
    const map = cache.get(file)?.map;
    if (!map) continue;
    for (const n of list) {
      const m = map.get(key(n));
      if (m && !out[n]) out[n] = m;
    }
  }
  return out;
}
