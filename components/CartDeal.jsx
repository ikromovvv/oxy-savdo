'use client';

// Savat ichida: davom etayotgan savdodagi skinlar holati
import Link from 'next/link';
import { useStore } from './StoreProvider';
import DealThumb from './DealThumb';
import { dealTitle, useDeal } from '@/lib/deal';

export default function CartDeal({ onGo }) {
  const { user } = useStore();
  const { deal, status, stage, cancelled, items, ref } = useDeal();
  if (deal?.type !== 'buy' || !user || (deal.steamid && deal.steamid !== user.steamid)) return null;
  return (
    <Link href={`/savdo?id=${encodeURIComponent(deal.id)}`} onClick={onGo} className="mx-5 mb-3 block flex-none rounded-2xl border border-orange-500/40 bg-orange-500/10 p-3">
      <div className="flex items-center gap-2 text-sm font-semibold">
        {stage < 3 && !cancelled && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-orange-400" />}
        <span className="flex-1">{dealTitle(status)}</span>
        <span className="font-mono text-xs text-muted">{ref}</span>
      </div>
      <div className="mt-2 flex gap-2 overflow-x-auto">
        {items.map((it, i) => <DealThumb key={i} src={it.image} className="h-12 w-16" />)}
      </div>
    </Link>
  );
}
