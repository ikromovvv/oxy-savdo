'use client';

// Buyurtma skinlari katalog ko'rinishida — adminga trade qilish qulay bo'lishi uchun.
// "Berildi" belgilari faqat shu brauzerda saqlanadi (localStorage), buyurtmani o'zgartirmaydi.

import { useEffect, useState } from 'react';
import { formatPrice } from '@/lib/products';

const WEAR_RE = /\((Factory New|Minimal Wear|Field-Tested|Well-Worn|Battle-Scarred)\)/;

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export default function OrderSkins({ orderRef, onClose }) {
  const [order, setOrder] = useState(null);
  const [err, setErr] = useState('');
  const [given, setGiven] = useState({});
  const [copied, setCopied] = useState('');
  const storeKey = `oxy:given:${orderRef}`;

  useEffect(() => {
    try {
      setGiven(JSON.parse(localStorage.getItem(storeKey)) || {});
    } catch {
      setGiven({});
    }
    let alive = true;
    fetch(`/api/admin/orders/${encodeURIComponent(orderRef)}?images=1`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        if (d.order) setOrder(d.order);
        else setErr('Buyurtma topilmadi');
      })
      .catch(() => alive && setErr("Yuklab bo'lmadi"));
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      alive = false;
      window.removeEventListener('keydown', onKey);
    };
  }, [orderRef, storeKey, onClose]);

  function toggle(i) {
    setGiven((prev) => {
      const next = { ...prev, [i]: !prev[i] };
      try {
        localStorage.setItem(storeKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  async function doCopy(key, text) {
    if (await copy(text)) {
      setCopied(key);
      setTimeout(() => setCopied(''), 1500);
    }
  }

  const items = order?.items || [];
  const count = items.reduce((s, it) => s + (it.qty || 1), 0);
  const done = items.filter((_, i) => given[i]).length;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Buyurtma ${orderRef}`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-line bg-panel"
      >
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
            <div className="text-sm font-bold">{orderRef}</div>
            {order && (
              <div className="text-xs text-muted">
                {order.customer?.name} · {count} ta · {formatPrice(order.total)} · berildi {done}/{items.length}
              </div>
            )}
          </div>
          {order?.tradeUrl && (
            <>
              <a href={order.tradeUrl} target="_blank" rel="noreferrer" className="btn-primary text-sm">
                Trade ochish
              </a>
              <button onClick={() => doCopy('url', order.tradeUrl)} className="rounded-xl border border-line px-3 py-2 text-xs hover:bg-white/10">
                {copied === 'url' ? 'Nusxalandi' : 'Trade URL nusxalash'}
              </button>
            </>
          )}
          <button onClick={onClose} aria-label="Yopish" className="ml-auto grid h-9 w-9 place-items-center rounded-xl border border-line text-lg leading-none hover:bg-white/10 sm:ml-0">
            ×
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {err && <p className="text-center text-sm text-rose-400">{err}</p>}
          {!err && !order && <p className="text-center text-sm text-muted">Yuklanmoqda…</p>}
          {order && !order.tradeUrl && <p className="mb-3 text-xs text-amber-300">Bu buyurtmada Trade URL yo'q.</p>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((it, i) => {
              const full = it.marketHashName || it.name;
              const wear = String(full).match(WEAR_RE)?.[1];
              return (
                <div
                  key={`${it.id}-${i}`}
                  className={`flex min-w-0 flex-col overflow-hidden rounded-xl border bg-white/[0.03] ${given[i] ? 'border-emerald-400/60 opacity-60' : 'border-line'}`}
                >
                  <div
                    className="relative grid h-24 place-items-center border-b-2 p-2"
                    style={{ borderColor: it.rarityColor || 'transparent' }}
                  >
                    {it.image ? (
                      <img src={it.image} alt="" loading="lazy" className="h-20 w-full object-contain" />
                    ) : (
                      <span className="text-xs text-muted">rasm yo'q</span>
                    )}
                    {it.qty > 1 && <span className="absolute right-1.5 top-1.5 rounded-md bg-white px-1.5 text-xs font-bold text-ink">× {it.qty}</span>}
                  </div>
                  <div className="flex flex-1 flex-col gap-1 p-2.5">
                    <div className="text-xs font-semibold leading-snug">{it.name}</div>
                    <div className="text-[11px] text-muted">
                      {[wear, it.floatValue != null ? `float ${Number(it.floatValue).toFixed(4)}` : null].filter(Boolean).join(' · ')}
                    </div>
                    <div className="text-xs">{formatPrice(it.price * (it.qty || 1))}</div>
                    <div className="mt-auto flex gap-1.5 pt-1.5">
                      <button onClick={() => doCopy(`n${i}`, full)} className="flex-1 rounded-lg border border-line py-1 text-[11px] hover:bg-white/10">
                        {copied === `n${i}` ? 'Nusxalandi' : 'Nomi'}
                      </button>
                      <button
                        onClick={() => toggle(i)}
                        aria-pressed={Boolean(given[i])}
                        className={`flex-1 rounded-lg border py-1 text-[11px] ${given[i] ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-300' : 'border-line hover:bg-white/10'}`}
                      >
                        {given[i] ? '✓ Berildi' : 'Berildi'}
                      </button>
                    </div>
                    {it.tgLink && (
                      <a href={it.tgLink} target="_blank" rel="noreferrer" className="text-[11px] text-accent hover:underline">
                        Telegram post ↗
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
