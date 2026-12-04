'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatPrice } from '@/lib/products';
import { Icon, Svg } from './ui';

const STATUS = {
  new: { label: 'Yangi ariza', cls: 'border-amber-400/40 bg-amber-400/10 text-amber-300' },
  accepted: { label: 'Skin qabul qilindi', cls: 'border-sky-400/40 bg-sky-400/10 text-sky-300' },
  paid: { label: "To'landi", cls: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300' },
  rejected: { label: 'Rad etildi', cls: 'border-rose-400/40 bg-rose-400/10 text-rose-300' },
};
const PAYOUT = { balance: 'Sayt balansi', cards: 'Karta', crypto: 'Kripto' };
const TG = { sent: 'Telegramga yuborildi', failed: 'Telegramga yuborilmadi', off: 'Telegram sozlanmagan', pending: 'Telegram: noma\'lum' };

const when = (ts) => {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
};
const usd = (v) => `$${Number(v || 0).toFixed(2)}`;
const tgLink = (h) => {
  const u = String(h || '').trim().replace(/^@/, '').replace(/^https?:\/\/t\.me\//, '');
  return /^[A-Za-z0-9_]{4,32}$/.test(u) ? `https://t.me/${u}` : null;
};

function Badge({ status }) {
  const s = STATUS[status] || STATUS.new;
  return <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${s.cls}`}>{s.label}</span>;
}

function SellCard({ s, canEdit, onUpdate, busy }) {
  const [open, setOpen] = useState(s.status === 'new');
  const tg = tgLink(s.tg);
  const credited = Boolean(s.credited);

  const act = (status, credit = false) => {
    if (credit && !confirm(`${formatPrice(s.sumUzs)} foydalanuvchi balansiga tushirilsinmi?\nSkin haqiqatan qabul qilinganini tekshirdingizmi?`)) return;
    if (status === 'rejected' && !confirm('Ariza rad etilsinmi?')) return;
    onUpdate(s.id, status, credit);
  };

  return (
    <div className="card overflow-hidden">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 p-4 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-muted">#{s.id}</span>
            <Badge status={s.status} />
            {credited && <span className="text-[11px] font-semibold text-emerald-300">Balansga tushdi</span>}
          </div>
          <div className="mt-1 truncate text-sm font-semibold">{s.name || s.steamid}</div>
          <div className="text-xs text-muted">{when(s.createdAt)} · {s.items?.length || 0} ta skin · {PAYOUT[s.payout] || s.payout}</div>
        </div>
        <div className="text-right">
          <div className="text-base font-bold">{usd(s.sumUsd)}</div>
          <div className="text-xs text-muted">≈ {formatPrice(s.sumUzs)}</div>
        </div>
        <Svg d={Icon.chevron} className={`h-4 w-4 text-muted transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="border-t border-line p-4">
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="space-y-1">
              <div className="label">Sotuvchi</div>
              {s.profileUrl ? (
                <a href={s.profileUrl} target="_blank" rel="noreferrer" className="block truncate text-accent hover:underline">Steam profil ↗</a>
              ) : null}
              <div className="font-mono text-xs text-muted">SteamID: {s.steamid}</div>
              {s.phone && <div>📞 <a href={`tel:${s.phone}`} className="hover:underline">{s.phone}</a></div>}
              {s.tg && <div>✈️ {tg ? <a href={tg} target="_blank" rel="noreferrer" className="hover:underline">{s.tg}</a> : s.tg}</div>}
            </div>
            <div className="space-y-1">
              <div className="label">To'lov</div>
              <div>{PAYOUT[s.payout] || s.payout} · {s.pct}% bozor narxidan</div>
              <div className="text-xs text-muted">Kurs: 1$ = {Number(s.usdUzs || 0).toLocaleString('ru-RU')} so'm</div>
              <div className="text-xs text-muted">{TG[s.telegram] || TG.pending}</div>
              {credited && <div className="text-xs text-emerald-300">Balansga tushirildi: {formatPrice(s.credited.amount)} · {when(s.credited.at)} · {s.credited.by}</div>}
            </div>
          </div>

          <div className="mt-4 divide-y divide-line rounded-xl border border-line">
            {(s.items || []).map((it, i) => (
              <div key={`${it.assetid}-${i}`} className="flex items-center gap-3 p-2.5">
                <div className="grid h-10 w-14 flex-none place-items-center rounded-lg bg-white/5">
                  {it.icon ? <img src={it.icon} alt="" className="max-h-full max-w-full object-contain" /> : <Svg d={Icon.image} className="h-4 w-4 text-muted" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm">{it.name}{it.exterior ? <span className="text-muted"> ({it.exterior})</span> : null}</div>
                  {it.assetid && <div className="font-mono text-[11px] text-muted">assetid {it.assetid}</div>}
                </div>
                <div className="text-right text-sm">
                  <div className="font-semibold">{usd(it.offer)}</div>
                  <div className="text-[11px] text-muted">bozor {usd(it.market)}</div>
                </div>
              </div>
            ))}
          </div>

          {(s.history || []).length > 0 && (
            <div className="mt-3 text-[11px] text-muted">
              {s.history.map((h, i) => (
                <span key={i} className="mr-3 inline-block">{when(h.at)} — {STATUS[h.status]?.label || h.status} ({h.by})</span>
              ))}
            </div>
          )}

          {canEdit && s.status !== 'paid' && s.status !== 'rejected' && (
            <div className="mt-4 flex flex-wrap gap-2">
              {s.status === 'new' && (
                <button disabled={busy} onClick={() => act('accepted')} className="btn-ghost text-sm disabled:opacity-50">Skin qabul qilindi</button>
              )}
              {s.payout === 'balance' ? (
                <button disabled={busy} onClick={() => act('paid', true)} className="btn-primary text-sm disabled:opacity-50">
                  Balansga tushirish ({formatPrice(s.sumUzs)})
                </button>
              ) : (
                <button disabled={busy} onClick={() => act('paid')} className="btn-primary text-sm disabled:opacity-50">To'landi deb belgilash</button>
              )}
              <button disabled={busy} onClick={() => act('rejected')} className="rounded-xl border border-rose-400/40 px-4 py-2 text-sm font-medium text-rose-300 transition hover:bg-rose-400/10 disabled:opacity-50">Rad etish</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminSells() {
  const [sells, setSells] = useState(null);
  const [canEdit, setCanEdit] = useState(false);
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setErr('');
    fetch('/api/admin/sells', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        setSells(d.sells || []);
        setCanEdit(Boolean(d.canEdit));
      })
      .catch(() => setErr("Arizalarni yuklab bo'lmadi"));
  }, []);

  useEffect(load, [load]);

  async function onUpdate(id, status, credit) {
    setBusy(true);
    try {
      const r = await fetch('/api/admin/sells', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status, credit }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'failed');
      setSells((list) => list.map((s) => (s.id === id ? d.sell : s)));
    } catch (e) {
      alert(`Xato: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  const counts = useMemo(() => {
    const c = { all: 0, new: 0, accepted: 0, paid: 0, rejected: 0 };
    for (const s of sells || []) {
      c.all++;
      c[s.status] = (c[s.status] || 0) + 1;
    }
    return c;
  }, [sells]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (sells || []).filter(
      (s) =>
        (filter === 'all' || s.status === filter) &&
        (!t || [s.id, s.name, s.steamid, s.tg, s.phone, ...(s.items || []).map((i) => i.name)].some((v) => String(v || '').toLowerCase().includes(t)))
    );
  }, [sells, filter, q]);

  const unpaidUsd = (sells || []).filter((s) => s.status === 'new' || s.status === 'accepted').reduce((a, s) => a + (s.sumUsd || 0), 0);

  return (
    <div>
      <p className="text-sm leading-relaxed text-muted">
        Foydalanuvchi "Sotish" sahifasida yuborgan arizalar. Ariza — bu so'rov: skin avtomatik olinmaydi va balansga pul avtomatik
        tushmaydi. Skinni Steam trade orqali qabul qilgach, shu yerda to'lovni belgilang.
        {!canEdit && ' Sizda faqat ko\'rish huquqi bor.'}
      </p>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4"><div className="label">Jami arizalar</div><div className="mt-1.5 text-2xl font-bold">{counts.all}</div></div>
        <div className="card p-4"><div className="label">Kutilmoqda</div><div className="mt-1.5 text-2xl font-bold text-amber-300">{counts.new + counts.accepted}</div><div className="text-xs text-muted">{usd(unpaidUsd)} to'lanmagan</div></div>
        <div className="card p-4"><div className="label">To'langan</div><div className="mt-1.5 text-2xl font-bold text-emerald-300">{counts.paid}</div></div>
        <div className="card p-4"><div className="label">Rad etilgan</div><div className="mt-1.5 text-2xl font-bold">{counts.rejected}</div></div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {['all', 'new', 'accepted', 'paid', 'rejected'].map((k) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${filter === k ? 'border-white bg-white text-ink' : 'border-line text-white/75 hover:border-white/30'}`}
          >
            {k === 'all' ? 'Hammasi' : STATUS[k].label} ({counts[k] || 0})
          </button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Qidirish: ism, SteamID, skin…" className="ml-auto min-w-0 flex-1 rounded-xl border border-line bg-white/5 px-3 py-1.5 text-sm outline-none focus:border-white/30 sm:max-w-xs" />
        <button onClick={load} aria-label="Yangilash" className="grid h-8 w-8 place-items-center rounded-lg border border-line text-white/75 hover:border-white/30">
          <Svg d={Icon.refresh} className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {err && <p className="text-sm text-rose-400">{err}</p>}
        {!sells && !err && <div className="h-24 animate-pulse rounded-2xl bg-white/5" />}
        {sells && shown.length === 0 && (
          <div className="card p-8 text-center text-sm text-muted">
            {counts.all === 0 ? "Hali ariza yo'q. Bu sahifa ishga tushgandan oldingi arizalar faqat Telegram chatida." : 'Mos ariza topilmadi.'}
          </div>
        )}
        {shown.map((s) => (
          <SellCard key={s.id} s={s} canEdit={canEdit} onUpdate={onUpdate} busy={busy} />
        ))}
      </div>
    </div>
  );
}
