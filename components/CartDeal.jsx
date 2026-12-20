'use client';

// Savat ichida: tugallanmagan savdolar (sotib olish va sotish) — serverdan olinadi, har qanday qurilmada ko'rinadi
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useStore } from './StoreProvider';
import DealThumb from './DealThumb';
import { ChevronDown } from './icons';
import { dealTitle } from '@/lib/deal';
import { formatPrice } from '@/lib/products';

const sellTitle = (status) => (status === 'paid' ? "Pul muzlatilgan balansda" : status === 'accepted' ? 'Skin qabul qilindi' : "Admin ko'rib chiqmoqda");

// empty — savat bo'sh bo'lsa ro'yxat ochiq turadi, skin bor bo'lsa bitta qatorga yig'iladi
export default function CartDeal({ onGo, empty }) {
  const { user } = useStore();
  const [deals, setDeals] = useState([]);
  const [toggled, setToggled] = useState(null);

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
  const open = toggled ?? empty;
  return (
    <div className="mb-3 overflow-hidden rounded-2xl border border-line bg-white/[0.04]">
      <button type="button" onClick={() => setToggled(!open)} aria-expanded={open} className="flex w-full items-center gap-2.5 px-4 py-3 text-left">
        <span className="h-2 w-2 flex-none animate-pulse rounded-full bg-orange-400" />
        <span className="flex-1 text-sm font-semibold">Faol savdolar</span>
        <span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-xs font-bold text-orange-300">{deals.length}</span>
        <ChevronDown className={`h-4 w-4 text-muted transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
          {deals.map((d) => (
            <li key={d.id}>
              <Link href={`/savdo?id=${encodeURIComponent(d.id)}${d.type === 'sell' ? '&type=sell' : ''}`} onClick={onGo} className="flex items-center gap-3 px-3 py-2.5 transition hover:bg-white/[0.05]">
                <DealThumb src={d.items[0]?.image} className="h-11 w-14" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">
                    {d.items[0]?.name}
                    {d.items.length > 1 && <span className="text-muted"> +{d.items.length - 1}</span>}
                  </span>
                  <span className="block truncate text-[11px] text-orange-300">
                    {d.type === 'buy' ? 'Xarid' : 'Sotuv'} · {d.type === 'buy' ? dealTitle(d.status) : sellTitle(d.status)}
                  </span>
                </span>
                <span className="flex-none whitespace-nowrap text-[13px] font-semibold">{formatPrice(d.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
