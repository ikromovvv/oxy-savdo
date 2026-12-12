import { NextResponse } from 'next/server';
import { limitOr429 } from '@/lib/rateLimit';
import { listProducts } from '@/lib/productStore';
import { getSkinById, queryCatalog } from '@/lib/skinportFeed';
import { getListings } from '@/lib/tgListings';
import { checkAvailability as lisAvailability, configured as lisConfigured } from '@/lib/fulfill/lis';

export const dynamic = 'force-dynamic';

// POST /api/cart/check { items: [{ id, kind, lisId? }] } -> { unavailable: [id, ...] }
// Savatdagi skin sotilib ketgan bo'lsa, savatda "Sotilgan" bo'limida ko'rsatish uchun.
// Aniqlab bo'lmasa (tarmoq xatosi) — band mavjud deb hisoblanadi (noto'g'ri "sotilgan" demaymiz).
export async function POST(req) {
  const limited = await limitOr429(req, 'cartcheck', { limit: 40, windowSec: 60 });
  if (limited) return limited;

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const items = (Array.isArray(body?.items) ? body.items : []).slice(0, 40).map((i) => ({
    id: String(i?.id || ''),
    kind: i?.kind === 'tgskin' ? 'tgskin' : i?.kind === 'skin' ? 'skin' : 'product',
    lisId: Number.isInteger(Number(i?.lisId)) && Number(i.lisId) > 0 ? Number(i.lisId) : null,
  })).filter((i) => i.id);

  const unavailable = new Set();

  try {
    // Telegram kanal skinlari
    const tg = items.filter((i) => i.kind === 'tgskin');
    if (tg.length) {
      const { items: list } = await getListings();
      const map = new Map(list.map((x) => [x.id, x]));
      for (const i of tg) if (map.get(i.id)?.status !== 'available') unavailable.add(i.id);
    }
  } catch {}

  try {
    // LIS aniq nusxalari
    const lis = items.filter((i) => i.kind === 'skin' && i.lisId);
    if (lis.length && lisConfigured()) {
      const av = await lisAvailability(lis.map((i) => i.lisId));
      if (av?.available) {
        for (const i of lis) if (!(Number(av.available[String(i.lisId)]) > 0)) unavailable.add(i.id);
      }
    }
  } catch {}

  try {
    // katalogdagi boshqa skinlar (listing / umumiy)
    const plain = items.filter((x) => x.kind === 'skin' && !x.lisId);
    // katalog bo'sh / yuklanmagan bo'lsa hammasini "sotilgan" deb belgilamaymiz
    if (plain.length && (await queryCatalog({ limit: 1 })).total > 0) {
      for (const i of plain) {
        const s = await getSkinById(i.id).catch(() => undefined);
        if (s === null) unavailable.add(i.id);
        else if (s?.availableAfter && Date.parse(s.availableAfter) > Date.now()) unavailable.add(i.id);
      }
    }
  } catch {}

  try {
    const prods = items.filter((i) => i.kind === 'product');
    if (prods.length) {
      const list = await listProducts('all');
      const ids = new Set(list.map((p) => p.id));
      for (const i of prods) if (!ids.has(i.id)) unavailable.add(i.id);
    }
  } catch {}

  return NextResponse.json({ ok: true, unavailable: [...unavailable] });
}
