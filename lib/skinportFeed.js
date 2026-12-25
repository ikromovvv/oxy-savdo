// Skinport public API orqali CS2 skin katalogi.
// GET https://api.skinport.com/v1/items?app_id=730&currency=USD
//  - Bepul, kalitsiz.
//  - Rate limit ~8 so'rov / 5 daqiqa -> butun ro'yxatni bir marta olib,
//    xotirada + KV'da 30 daqiqa keshlaymiz (barcha serverless instancelar
//    uchun bitta so'rov).
//  - Javob: { market_hash_name, min_price, suggested_price, quantity, ... }
//    Rasm / rariteti / float oralig'i — /api/skins route'ida CSGO-API
//    (getSkinMeta) dan qo'shiladi.
//
// Eski lib/lisSkinsFeed.js (LIS-SKINS to'liq eksporti) Vercel'da OOM berardi —
// shu modul uni almashtiradi.

import { USD_UZS } from './rate.js';
import { kvEnabled, kvGet, kvSet } from './kv';
import { queryListings, getListingById, getRelatedListings } from './cs2shopListings';
import { fetchLisAggregated } from './lisCatalog';

const API_URL = 'https://api.skinport.com/v1/items';
const APP_ID = 730;
const CURRENCY = 'USD';
// Katalog manbasi (SKINS_SOURCE): skinport (birlamchi) | lis (LIS-SKINS, nom darajasida) | cs2shop (har nusxa alohida)
const SRC = (process.env.SKINS_SOURCE || 'skinport').toLowerCase();
const SOURCE = SRC === 'cs2shop' ? 'cs2shop' : SRC === 'lis' ? 'lis' : 'skinport';
// LIS: narxlar tez o'zgaradi — 5 daqiqa, KV'siz (qisqa ro'yxat ~0.5 MB, ETag bilan arzon)
const CACHE_TTL = (SOURCE === 'lis' ? 5 : 30) * 60 * 1000;
const KV_KEY = 'oxy:skinport';

const MAX_ITEMS = Number(process.env.SKINS_MAX_ITEMS) || (SOURCE === 'lis' ? 40000 : 2000);

// Skinlar standart holda YOQILGAN. O'chirish uchun: SKINS_ENABLED=false
const SKINS_ENABLED = process.env.SKINS_ENABLED !== 'false';

// ---------------------------------------------------------------------------
// Nomdan qurol / naqsh / holatni ajratib olish (LIS-SKINS moduli bilan bir xil)
// ---------------------------------------------------------------------------

import { classifyWeapon, parseSkinName, slugify } from './skinNames';
import { typeOf } from './lisAdminCatalog';

// ---------------------------------------------------------------------------
// Katalogni qurish (Skinport -> bizning shakl) + keshlash
// ---------------------------------------------------------------------------

let memCache = { items: null, weaponTypes: [], ts: 0 };
let inflight = null;

async function fetchSkinport() {
  // DIQQAT: Accept-Encoding'ni QO'LDA qo'ymaymiz — Node fetch (undici) o'zi
  // br/gzip so'raydi va ochadi. Qo'lda qo'ysak, ochilmagan bayt keladi.
  const res = await fetch(`${API_URL}?app_id=${APP_ID}&currency=${CURRENCY}&tradable=0`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    const err = new Error('skinport_fetch_failed');
    err.code = res.status === 429 ? 'rate_limited' : 'fetch_failed';
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

function toCatalog(raw) {
  const seen = new Set();
  const all = [];
  for (const it of raw) {
    const name = it.market_hash_name;
    if (!name) continue;

    const parsed = parseSkinName(name);
    if (!parsed) continue;

    // qurol skinlari + agentlar va musiqa kitlari (stiker, keys va h.k. katalogga kirmaydi)
    const gear = classifyWeapon(parsed.weaponBase);
    const weaponType = gear || typeOf(name, parsed);
    if (!gear && weaponType !== 'agent' && weaponType !== 'music') continue;

    const id = slugify(name);
    if (!id || seen.has(id)) continue;

    const usd = Number(it.min_price ?? it.suggested_price ?? it.median_price ?? it.mean_price) || 0;
    if (usd <= 0) continue;

    seen.add(id);
    all.push({
      id,
      category: 'skins',
      weaponType,
      wear: gear ? parsed.wear || null : null,
      stattrak: parsed.stattrak,
      souvenir: parsed.souvenir,
      // agent nomida qavs bo'lishi mumkin — u "holat" emas, to'liq nom qoladi
      name: gear ? `${parsed.weaponBase} | ${parsed.skinName}` : name.replace(/^StatTrak™ /, ''),
      fullName: name,
      price: Math.max(0, Math.round(usd * USD_UZS)),
      count: Number.isFinite(it.quantity) ? it.quantity : null,
      ...(it.costUsd ? { costUsd: it.costUsd, priceUsd: usd, listingId: it.listingId || null } : {}),
      ...(it.locked ? { locked: true } : {}),
    });
  }

  // Eng ko'p mavjud (quantity) skinlarni oldinga qo'yib, MAX_ITEMS ta olamiz —
  // shunda katalog haqiqiy, sotib olsa bo'ladigan skinlar bilan to'ladi.
  all.sort((a, b) => (b.count || 0) - (a.count || 0) || b.price - a.price);
  const items = all.slice(0, MAX_ITEMS);
  items.sort((a, b) => b.price - a.price);

  const weaponTypes = [...new Set(items.map((i) => i.weaponType))];
  return { items, weaponTypes };
}

async function getCatalog() {
  if (!SKINS_ENABLED) return { items: [], weaponTypes: [], ts: Date.now() };

  if (memCache.items && Date.now() - memCache.ts < CACHE_TTL) return memCache;
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      // 1) KV keshi (barcha instancelar uchun umumiy) — LIS manbasida KV ishlatilmaydi
      if (kvEnabled && SOURCE !== 'lis') {
        try {
          const raw = await kvGet(KV_KEY);
          if (raw) {
            const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
            if (parsed?.items && Date.now() - (parsed.ts || 0) < CACHE_TTL) {
              memCache = { ...parsed };
              return memCache;
            }
          }
        } catch (e) {
          console.error('[skinport] KV o\'qish xato:', e.message);
        }
      }

      // 2) Skinport'dan yangilash
      const built = toCatalog(SOURCE === 'lis' ? await fetchLisAggregated() : await fetchSkinport());
      memCache = { ...built, ts: Date.now() };

      if (kvEnabled && SOURCE !== 'lis') {
        try {
          await kvSet(KV_KEY, JSON.stringify(memCache));
        } catch (e) {
          console.error('[skinport] KV yozish xato:', e.message);
        }
      }
      return memCache;
    } catch (e) {
      // Skinport ishlamasa — bor bo'lsa eski keshni qaytaramiz, bo'lmasa bo'sh
      console.error('[skinport] xato:', e.code || e.message);
      if (memCache.items) return memCache;
      return { items: [], weaponTypes: [], ts: Date.now(), error: e.code || 'fetch_failed' };
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

// ---------------------------------------------------------------------------
// Ommaviy API — lisSkinsFeed.js bilan bir xil imzolar
// ---------------------------------------------------------------------------

export async function queryCatalog(filters = {}) {
  if (SOURCE === 'cs2shop') return queryListings(filters);
  const { items, weaponTypes, error } = await getCatalog();
  let list = items;

  if (filters.query && filters.query.trim()) {
    const q = filters.query.trim().toLowerCase();
    list = list.filter((p) => p.name.toLowerCase().includes(q));
  }
  // Mavjudlik: 'now' | 'unlocked' = hozir olsa bo'ladi; 'later' | 'locked' = hozir band (keyin ochiladi)
  if (filters.availability === 'now' || filters.availability === 'unlocked') list = list.filter((p) => !p.locked);
  if (filters.availability === 'later' || filters.availability === 'locked') list = list.filter((p) => p.locked);
  if (filters.wear && filters.wear !== 'all') {
    // bir nechta holat: vergul bilan ajratilgan ('Factory New,Minimal Wear')
    const wears = String(filters.wear).split(',').map((w) => w.trim()).filter(Boolean);
    list = list.filter((p) => wears.includes(p.wear));
  }
  if (filters.rarity && filters.rarity !== 'all') {
    const { rarityOf } = await import('./skinImages.js');
    list = list.filter((p) => rarityOf(p.name) === filters.rarity);
  }
  const from = parseFloat(filters.priceFrom);
  const to = parseFloat(filters.priceTo);
  if (Number.isFinite(from)) list = list.filter((p) => p.price >= from);
  if (Number.isFinite(to)) list = list.filter((p) => p.price <= to);

  // kategoriya tablari uchun sonlar: qurol turi filtridan tashqari hamma filtr hisobga olinadi
  const weaponCounts = {};
  for (const p of list) weaponCounts[p.weaponType] = (weaponCounts[p.weaponType] || 0) + 1;

  if (filters.weaponType && filters.weaponType !== 'all') {
    list = list.filter((p) => p.weaponType === filters.weaponType);
  }

  // qurol modellari (AWP, M4A4...) va ularning soni: model filtridan tashqari hamma filtr hisobga olinadi
  const gunOf = (p) => (p.weaponType === 'agent' || p.weaponType === 'music' ? null : p.name.split(' | ')[0]);
  const gunCounts = new Map();
  for (const p of list) {
    const g = gunOf(p);
    if (g) gunCounts.set(g, (gunCounts.get(g) || 0) + 1);
  }
  const weapons = [...gunCounts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  if (filters.gun) {
    const guns = new Set(String(filters.gun).split(',').filter(Boolean));
    list = list.filter((p) => guns.has(gunOf(p)));
  }

  list = [...list].sort((a, b) =>
    filters.sort === 'count_desc'
      ? (b.count || 0) - (a.count || 0) || b.price - a.price
      : filters.sort === 'price_asc'
        ? a.price - b.price
        : b.price - a.price
  );

  const total = list.length;
  const offset = Math.max(0, Number(filters.offset) || 0);
  const limit = Math.min(120, Math.max(1, Number(filters.limit) || 60));
  const page = list.slice(offset, offset + limit);

  return { total, items: page, weaponTypes, weaponCounts, weapons, error, hasLocked: items.some((p) => p.locked) };
}

export async function getSkinById(id) {
  if (SOURCE === 'cs2shop') return getListingById(id);
  const { items } = await getCatalog();
  return items.find((p) => p.id === id) || null;
}

// FAQAT testlar uchun: katalog keshini oldindan to'ldiradi (tarmoqsiz).
export function __seedCatalogForTest(items) {
  memCache = { items, weaponTypes: [...new Set(items.map((i) => i.weaponType))], ts: Date.now() };
}

export async function getRelatedSkins(id, weaponType, limit = 4) {
  if (SOURCE === 'cs2shop') return getRelatedListings(id, weaponType, limit);
  const { items } = await getCatalog();
  const cur = items.find((p) => p.id === id);
  // avval shu qurolning (masalan Talon Knife) boshqa naqshlari, so'ng shu turdagi boshqalar; mashhurlari (count) oldinda
  const weapon = cur ? cur.name.split(' | ')[0] : null;
  const rank = (p) => (weapon && p.name.startsWith(weapon + ' | ') ? 0 : 1);
  const seenNames = new Set(cur ? [cur.name] : []);
  const out = [];
  const pool = items
    .filter((p) => p.id !== id && p.weaponType === weaponType)
    .sort((a, b) => rank(a) - rank(b) || (b.count || 0) - (a.count || 0));
  for (const p of pool) {
    // bitta naqsh nomidan (wear variantlaridan) faqat bittasi — ro'yxat xilma-xil bo'lsin
    if (seenNames.has(p.name)) continue;
    seenNames.add(p.name);
    out.push(p);
    if (out.length >= limit) break;
  }
  return out;
}

// Shu skinning boshqa variantlari: wear'lar (FN/MW/FT/WW/BS) va StatTrak™ / oddiy — "N ta taklif, X dan"
export async function getSkinVariants(item) {
  if (!item || SOURCE === 'cs2shop') return [];
  const { items } = await getCatalog();
  return items
    .filter((p) => p.name === item.name)
    .map((p) => ({
      id: p.id,
      wear: p.wear,
      stattrak: p.stattrak,
      souvenir: p.souvenir,
      price: p.price,
      priceUsd: p.priceUsd ?? null,
      count: p.count,
      fullName: p.fullName,
    }));
}

// market_hash_name -> narx (USD). Steam bozor "priceoverview" o'rniga —
// bitta so'rov, 30 daqiqa keshlanadi. Steam inventarini narxlashda ishlatiladi.
let priceMemCache = { map: null, ts: 0 };

export async function getSkinportPriceMap() {
  if (priceMemCache.map && Date.now() - priceMemCache.ts < CACHE_TTL) {
    return priceMemCache.map;
  }
  try {
    const raw = await fetchSkinport();
    const map = new Map();
    for (const it of raw) {
      const usd = Number(it.min_price ?? it.suggested_price ?? it.median_price ?? it.mean_price) || 0;
      if (it.market_hash_name && usd > 0) map.set(it.market_hash_name, usd);
    }
    priceMemCache = { map, ts: Date.now() };
    return map;
  } catch (e) {
    console.error('[skinport] narx xaritasi xato:', e.code || e.message);
    return priceMemCache.map || new Map();
  }
}
