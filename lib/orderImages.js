// Buyurtma bandlariga rasm va rarity rangini qo'shadi (buyurtmada rasm saqlanmaydi).
import { getSkinMeta } from './skinImages';
import { listProducts } from './productStore';

export async function withImages(items = []) {
  const baseName = (it) =>
    String(it.marketHashName || it.name || '')
      .replace(/StatTrak™\s*|Souvenir\s+/g, '')
      .replace(/\s*\((Factory New|Minimal Wear|Field-Tested|Well-Worn|Battle-Scarred)\)\s*$/, '')
      .trim();
  const skins = items.filter((it) => it.kind === 'skin' || it.kind === 'tgskin');
  const meta = skins.length ? await getSkinMeta(skins.map(baseName)).catch(() => ({})) : {};
  const products = items.some((it) => it.kind === 'product')
    ? new Map((await listProducts('all').catch(() => [])).map((p) => [p.id, p]))
    : new Map();
  return items.map((it) => {
    const m = it.kind === 'product' ? null : meta[baseName(it)];
    const p = products.get(it.id);
    return { ...it, image: m?.image || p?.images?.[0] || p?.image || null, rarityColor: m?.rarityColor || null };
  });
}
