'use client';

// Faol savdo oynasi (burchakda): holat, admin, raqam, summa, o'tgan vaqt.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useStore } from './StoreProvider';
import DealThumb from './DealThumb';
import { formatPrice } from '@/lib/products';
import { useReviewed } from './ReviewForm';
import { clock, dealTitle, saveDeal, useDeal } from '@/lib/deal';
import { ChevronDown, ChevronUp, X } from './icons';

export default function DealDock() {
  const pathname = usePathname();
  const { user } = useStore();
  const { deal, status, stage, cancelled, expired, timer, items, total, ref } = useDeal();
  const reviewed = useReviewed(true);
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);

  // muddati tugagan savdo oynadan o'zi yo'qoladi
  useEffect(() => {
    if (expired) saveDeal(null);
  }, [expired]);

  if (!deal || !user || (deal.steamid && deal.steamid !== user.steamid) || /^\/(admin|savdo|rozigrish\/app)/.test(pathname || '')) return null;
  const over = cancelled || stage === 3;
  const href = deal.id ? `/savdo?id=${encodeURIComponent(deal.id)}${deal.type === 'sell' ? '&type=sell' : ''}` : '/savdo';
  const row = (label, value) => (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="text-muted">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );

  return (
    <div className="nudge-in fixed bottom-20 right-3 z-50 w-[min(92vw,330px)] rounded-2xl border border-line bg-[#222228] p-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.65)] sm:bottom-24 sm:right-6">
      <div className="flex items-center gap-2.5">
        <button onClick={() => setOpen((v) => !v)} aria-label="Savdo oynasi" className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
          {open ? <ChevronDown className="h-4 w-4 flex-none text-muted" /> : <ChevronUp className="h-4 w-4 flex-none text-muted" />}
          {!over && <span className="h-4 w-4 flex-none animate-spin rounded-full border-2 border-white/20 border-t-accent" />}
          <span className="truncate text-sm font-bold">{dealTitle(status)}</span>
        </button>
        {over && (
          <button onClick={() => saveDeal(null)} aria-label="Yopish" className="grid h-7 w-7 place-items-center rounded-full text-muted hover:text-white"><X className="h-4 w-4" /></button>
        )}
      </div>
      {open && (
        <div className="mt-3 space-y-2">
          {items.slice(0, 2).map((it, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              <DealThumb src={it.image} className="h-9 w-11" />
              <span className="min-w-0 truncate">{it.name}</span>
            </div>
          ))}
          {items.length > 2 && <div className="text-xs text-muted">+{items.length - 2} ta</div>}
          {row('Admin', 'OXY admin')}
          {ref &&
            row(
              'Savdo raqami',
              <button onClick={() => navigator.clipboard?.writeText(ref).then(() => setCopied(true))} className="font-mono hover:text-accent" title="Nusxa olish">
                #{ref} {copied ? '✓' : '⧉'}
              </button>
            )}
          {total > 0 && row('Savdo summasi', formatPrice(total))}
          <div className="flex items-center gap-3 pt-1">
            <Link href={href} className="flex-1 rounded-xl bg-gradient-to-b from-orange-400 to-orange-600 px-3 py-2.5 text-center text-xs font-bold uppercase text-white hover:brightness-110">{stage === 3 && !cancelled && reviewed === false ? 'Sharh qoldirish' : "Savdoni ko'rish"}</Link>
            {!over && <span className="font-mono text-lg font-bold tabular-nums text-orange-400">{clock(timer)}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
