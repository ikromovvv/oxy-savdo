'use client';

// Savat ichida: tugallanmagan savdolar (sotib olish va sotish) — serverdan olinadi, har qanday qurilmada ko'rinadi
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useStore } from './StoreProvider';
import DealThumb from './DealThumb';
import { dealTitle } from '@/lib/deal';
import { formatPrice } from '@/lib/products';

const sellTitle = (status) => (status === 'paid' ? "Pul muzlatilgan balansda" : status === 'accepted' ? 'Skin qabul qilindi' : "Admin ko'rib chiqmoqda");

export default function CartDeal({ onGo }) {
  const { user } = useStore();
  const [deals, setDeals] = useState([]);

  useEffect(() => {
    if (!user) return undefined;
    let off = false;
    const load = () =>
      fetch('/api/my/deals', { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => !off && setDeals(d.deals || []))
        .catch(() => {});
    load();
    const t = setInterval(load, 15000);
    return () => {
      off = true;
      clearInterval(t);
    };
  }, [user]);

  if (!user || !deals.length) return null;
  return (
    <div className="mx-5 mb-3 max-h-[45vh] flex-none space-y-2 overflow-y-auto">
      {deals.map((d) => (
        <Link key={d.id} href={d.type === 'buy' ? `/savdo?id=${encodeURIComponent(d.id)}` : '/sotish'} onClick={onGo} className="block rounded-2xl border border-orange-500/40 bg-orange-500/10 p-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className="h-4 w-4 flex-none animate-spin rounded-full border-2 border-white/20 border-t-orange-400" />
            <span className="flex-1">{d.type === 'buy' ? dealTitle(d.status) : sellTitle(d.status)}</span>
            <span className="text-xs text-muted">{d.type === 'buy' ? 'Xarid' : 'Sotuv'}</span>
          </div>
          {d.items.slice(0, 4).map((it, i) => (
            <div key={i} className="mt-2 flex items-center gap-2">
              <DealThumb src={it.image} />
              <span className="min-w-0 flex-1 truncate text-xs">{it.name}</span>
              <span className="flex-none text-xs font-semibold">{formatPrice(it.price)}</span>
            </div>
          ))}
          {d.items.length > 4 && <div className="mt-1 text-[11px] text-muted">+{d.items.length - 4} ta skin</div>}
          <div className="mt-2 flex justify-between border-t border-white/10 pt-2 text-xs">
            <span className="font-mono text-muted">{d.ref}</span>
            <span className="font-semibold">{formatPrice(d.total)}</span>
          </div>
        </Link>
      ))}
    </div>
  );
}
