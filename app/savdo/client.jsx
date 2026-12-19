'use client';

// Savdo oynasi: bosqichlar, holat, o'tgan vaqt, tafsilotlar va yonida operator bilan chat.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import ChatWidget from '@/components/ChatWidget';
import { formatPrice } from '@/lib/products';
import { useStore } from '@/components/StoreProvider';

const STEPS = { buy: ['Savdoni tasdiqlash', "To'lov", 'Yakunlash'], sell: ['Savdoni tasdiqlash', "To'lovni olish", 'Yakunlash'] };
// buyurtma holati -> nechanchi bosqich (3 = hammasi tugagan)
const STAGE = { new: 0, pending: 0, paid: 2, fulfilling: 2, sent: 2, done: 3 };
const pad = (n) => String(n).padStart(2, '0');

export default function DealClient() {
  useStore(); // til o'zgarsa narx qo'shimchasi yangilansin
  const [deal, setDeal] = useState(undefined);
  const [order, setOrder] = useState(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    let saved = null;
    try {
      saved = JSON.parse(sessionStorage.getItem('oxy:deal'));
    } catch {}
    const id = new URLSearchParams(window.location.search).get('id');
    setDeal(id && saved?.id !== id ? { type: 'buy', id } : saved);
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (deal?.type !== 'buy' || !deal.id) return undefined;
    const load = () =>
      fetch(`/api/orders/${encodeURIComponent(deal.id)}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => d.order && setOrder(d.order))
        .catch(() => {});
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [deal]);

  if (deal === undefined) return <div className="container-site py-24" />;
  if (!deal) {
    return (
      <div className="container-site py-24 text-center">
        <p className="text-muted">Faol savdo yo'q.</p>
        <Link href="/buyurtmalarim" className="btn-primary mt-5 inline-flex">Buyurtmalarim</Link>
      </div>
    );
  }

  const status = order?.status || 'new';
  const cancelled = status === 'cancelled' || status === 'refunded';
  const stage = STAGE[status] ?? 0;
  const start = order?.createdAt ? new Date(order.createdAt).getTime() : deal.at || now;
  const sec = Math.max(0, Math.floor((now - start) / 1000));
  const items = order?.items || deal.items || [];
  const total = order?.total ?? deal.total;
  const title = cancelled ? 'Savdo bekor qilindi' : stage === 3 ? 'Savdo yakunlandi' : stage === 2 ? 'Skin yuborilmoqda' : 'Operator tasdiqlashi kutilmoqda';

  return (
    <section className="container-site py-8">
      <h1 className="text-2xl font-bold uppercase tracking-tight">{deal.type === 'sell' ? 'Skin sotish' : 'Skin sotib olish'}</h1>

      <ol className="mt-5 grid grid-cols-3 gap-3">
        {STEPS[deal.type === 'sell' ? 'sell' : 'buy'].map((s, i) => (
          <li key={s} className="text-xs">
            <div className={`h-1 rounded-full ${cancelled ? 'bg-rose-500/40' : i < stage ? 'bg-emerald-400' : i === stage ? 'animate-pulse bg-accent' : 'bg-white/10'}`} />
            <div className={`mt-2 ${i <= stage ? 'text-white' : 'text-muted'}`}>{i + 1}. {s}</div>
          </li>
        ))}
      </ol>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="card self-start p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-3 text-lg font-semibold">
              {stage < 3 && !cancelled && <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-accent" />}
              {title}
            </h2>
            {stage < 3 && !cancelled && (
              <span className="rounded-2xl bg-white/5 px-5 py-2 font-mono text-2xl font-bold tabular-nums" title="O'tgan vaqt">
                {sec >= 3600 ? `${Math.floor(sec / 3600)}:` : ''}{pad(Math.floor(sec / 60) % 60)}:{pad(sec % 60)}
              </span>
            )}
          </div>

          <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm leading-relaxed text-amber-200">
            {deal.type === 'sell'
              ? 'Arizangiz operatorga yuborildi. Operator chatda javob bermaguncha hech kimga skin yubormang.'
              : "Buyurtmangiz operatorga yuborildi. To'lov tartibini operator chatda yozadi — boshqa odamga pul o'tkazmang."}
          </p>

          <dl className="mt-5 space-y-2 text-sm">
            {(order?.ref || deal.ref) && (
              <div className="flex justify-between gap-4"><dt className="text-muted">Savdo raqami</dt><dd className="font-mono font-semibold">{order?.ref || deal.ref}</dd></div>
            )}
            {total > 0 && <div className="flex justify-between gap-4"><dt className="text-muted">Savdo summasi</dt><dd className="font-semibold">{formatPrice(total)}</dd></div>}
          </dl>

          {items.length > 0 && (
            <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
              {items.map((it, i) => (
                <li key={i} className="flex justify-between gap-4 py-2.5">
                  <span className="min-w-0 truncate">{it.name}</span>
                  <span className="flex-none text-muted">{formatPrice(it.price)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <ChatWidget embedded />
      </div>
    </section>
  );
}
