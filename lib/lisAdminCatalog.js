// Admin paneli uchun LIS-SKINS katalogi: ochiq "qisqa ro'yxat" (nom darajasida) ustida filtr / saralash / sahifalash.
// Manba: lib/lisCatalog.js fetchLisShortList() — [{ name, price, unlocked_price, url, count }].
//   price          — eng arzon nusxa (qulfli bo'lishi mumkin)
//   unlocked_price — eng arzon QULFSIZ nusxa (yo'q bo'lsa null)
// Sof funksiya (tarmoqsiz) — testlash oson.

import { parseSkinName, classifyWeapon } from './skinNames';
import COLORS from './skinColors.json';
import AGENTS from './agentMeta.json';

const isAgent = (name) => Object.hasOwn(AGENTS, String(name).replace(/\s+/g, ' ').trim().toLowerCase());

const PER_PAGE = 48;

// Buyum turi: qurol turlari, agent, stiker, nashivka, graffiti, musiqa kiti, brelok, keys/kapsula, boshqa
export function typeOf(name, parsed) {
  if (isAgent(name)) return 'agent';
  const gear = parsed && classifyWeapon(parsed.weaponBase);
  if (gear) return gear;
  const n = String(name).replace(/^StatTrak™ /, '');
  if (/^Sticker \|/i.test(n)) return 'sticker';
  if (/^Patch \|/i.test(n)) return 'patch';
  if (/^(Sealed )?Graffiti \|/i.test(n)) return 'graffiti';
  if (/^Music Kit \|/i.test(n)) return 'music';
  if (/^Charm \|/i.test(n)) return 'charm';
  if (/ (Case|Key|Capsule|Package|Pass|Box)$|^Name Tag/i.test(n)) return 'case';
  if (n.startsWith('★')) return 'knife'; // oddiy (skinsiz) pichoq
  return 'other';
}

// Rang filtri: lib/skinColors.json (scripts/gen-skin-colors.mjs) — { "ak-47 | redline": "black,red" }
const PHASE_RE = /\s+(Phase\s*\d|Ruby|Sapphire|Black Pearl|Emerald)$/i;
const colorKey = (base) => String(base || '').replace(/^★\s*/, '').replace(/\s+/g, ' ').trim().toLowerCase();
export function colorsOf(baseName) {
  const v = COLORS[colorKey(baseName)] ?? COLORS[colorKey(String(baseName).replace(PHASE_RE, ''))];
  return v ? v.split(',') : [];
}
const SORTS = {
  price_desc: (a, b) => b.price - a.price,
  price_asc: (a, b) => a.price - b.price,
  count_desc: (a, b) => b.count - a.count || b.price - a.price,
};

// filters: query, weaponType, wear, rarity, availability ('all'|'unlocked'|'locked'),
//          priceFrom, priceTo (USD), sort, page
// opts.rarityOf(baseName) -> CSGO-API rarity nomi (rarity filtri uchun)
export function queryLisList(list, filters = {}, opts = {}) {
  const q = String(filters.query || '').trim().toLowerCase();
  const from = parseFloat(filters.priceFrom);
  const to = parseFloat(filters.priceTo);
  const wantColors = String(filters.color || '').split(',').map((c) => c.trim()).filter(Boolean);

  const rows = [];
  for (const e of list) {
    const name = e?.name;
    if (!name) continue;
    const parsed = parseSkinName(name);
    const weaponType = typeOf(name, parsed);
    const agent = weaponType === 'agent';
    const isGear = Boolean(parsed) && !!classifyWeapon(parsed.weaponBase);

    const unlockedPrice = Number(e.unlocked_price) > 0 ? Number(e.unlocked_price) : null;
    const price = unlockedPrice ?? (Number(e.price) || 0);
    if (!(price > 0)) continue;
    const unlocked = unlockedPrice != null;

    if (q && !name.toLowerCase().includes(q)) continue;
    if (filters.wear && filters.wear !== 'all' && (!isGear || parsed.wear !== filters.wear)) continue;
    if (Number.isFinite(from) && price < from) continue;
    if (Number.isFinite(to) && price > to) continue;
    if (filters.availability === 'unlocked' && !unlocked) continue;
    if (filters.availability === 'locked' && unlocked) continue;

    // agent nomida qavs ham bo'lishi mumkin — to'liq nom qoladi
    const baseName = isGear ? `${parsed.weaponBase} | ${parsed.skinName}` : name;
    if (filters.rarity && filters.rarity !== 'all') {
      const r = weaponType === 'knife' || weaponType === 'gloves' ? 'Extraordinary' : opts.rarityOf?.(baseName) || null;
      if (r !== filters.rarity) continue;
    }

    if (wantColors.length) {
      const have = colorsOf(baseName);
      if (!wantColors.some((c) => have.includes(c))) continue;
    }

    rows.push({
      name,
      baseName,
      weaponType,
      wear: isGear ? parsed.wear || null : null,
      stattrak: Boolean(parsed?.stattrak) || name.startsWith('StatTrak™'),
      souvenir: Boolean(parsed?.souvenir) || name.startsWith('Souvenir'),
      price,
      unlocked,
      lockedPrice: Number(e.price) > 0 ? Number(e.price) : null,
      count: Number(e.count) || 0,
      url: typeof e.url === 'string' && e.url.startsWith('https://lis-skins.') ? e.url : null,
    });
  }

  // kategoriya sonlari (qurol turi filtridan tashqari barcha filtrlar bilan): nusxalar soni
  const weaponCounts = {};
  for (const r of rows) weaponCounts[r.weaponType] = (weaponCounts[r.weaponType] || 0) + r.count;

  const sel = filters.weaponType && filters.weaponType !== 'all' ? rows.filter((r) => r.weaponType === filters.weaponType) : rows;

  let matched = 0;
  let value = 0;
  for (const r of sel) {
    matched += r.count;
    value += r.price * r.count;
  }

  const sorted = [...sel].sort(SORTS[filters.sort] || SORTS.price_desc);
  const pages = Math.max(1, Math.ceil(sorted.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(filters.page) || 1));
  const items = sorted.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return { total: sorted.length, matched, value: Math.round(value * 100) / 100, weaponCounts, page, pages, perPage: PER_PAGE, items };
}
