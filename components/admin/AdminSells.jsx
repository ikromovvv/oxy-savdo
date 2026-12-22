'use client';

import { offerUrl } from '@/lib/sellOffer';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatPrice } from '@/lib/products';
import { Icon, Svg } from './ui';
import { ask, notice } from '@/lib/dialog';

const STATUS = {
  new: { label: 'Yangi ariza', cls: 'border-amber-400/40 bg-amber-400/10 text-amber-300', dot: 'bg-amber-400' },
  accepted: { label: 'Skin qabul qilindi', cls: 'border-sky-400/40 bg-sky-400/10 text-sky-300', dot: 'bg-sky-400' },
  paid: { label: "To'landi", cls: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300', dot: 'bg-emerald-400' },
  rejected: { label: 'Rad etildi', cls: 'border-rose-400/40 bg-rose-400/10 text-rose-300', dot: 'bg-rose-400' },
};
const PAYOUT = { balance: 'Sayt balansi', cards: 'Karta', crypto: 'Kripto' };
const TG = { sent: 'Telegramga yuborildi', failed: 'Telegramga yuborilmadi', off: 'Telegram sozlanmagan', pending: "Telegram: noma'lum" };
const SOURCE = {
  skinport: { label: 'Skinport', note: 'Skinport eng arzon narxi (LIS narxidan arzonroq yoki LIS’da yo‘q)' },
  lis: { label: 'LIS-Skins', note: 'LIS-Skins qulfsiz eng arzon narxi (Skinport’dan arzonroq)' },
  client: { label: 'Tekshirilmagan', note: 'Steam inventar javob bermadi — narx sotuvchining brauzeridan olingan' },
};

const when = (ts) => {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
};
// ariza kursi bo'yicha so'mda
const som = (v, rate) => (v == null ? '—' : formatPrice(Math.round(v * (rate || 12700))));
const tgLink = (h) => {
  const u = String(h || '').trim().replace(/^@/, '').replace(/^https?:\/\/t\.me\//, '');
  return /^[A-Za-z0-9_]{4,32}$/.test(u) ? `https://t.me/${u}` : null;
};
const marketUrl = (it) => `https://steamcommunity.com/market/listings/730/${encodeURIComponent(it.marketHashName || it.name)}`;
const skinportUrl = (it) => `https://skinport.com/market?search=${encodeURIComponent(it.marketHashName || it.name)}`;
const lisUrl = (it) => `https://lis-skins.com/ru/market/csgo/?query=${encodeURIComponent(it.marketHashName || it.name)}`;
const invUrl = (steamid, it) => `https://steamcommunity.com/profiles/${steamid}/inventory/#730_2_${it.assetid}`;

function Badge({ status }) {
  const s = STATUS[status] || STATUS.new;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${s.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

function Thumb({ it, className = 'h-12 w-16' }) {
  return (
    <div
      className={`relative grid flex-none place-items-center overflow-hidden rounded-xl border bg-gradient-to-b from-white/[0.07] to-transparent ${className}`}
      style={{ borderColor: it.rarityColor ? `${it.rarityColor}66` : 'rgba(255,255,255,0.08)' }}
    >
      {it.icon ? <img src={it.icon} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} className="max-h-full max-w-full object-contain p-1" /> : <Svg d={Icon.image} className="h-4 w-4 text-muted" />}
      {it.rarityColor && <span className="absolute inset-x-0 bottom-0 h-0.5" style={{ background: it.rarityColor }} />}
    </div>
  );
}

function Row({ k, v, mono }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 text-sm">
      <span className="text-muted">{k}</span>
      <span className={`text-right ${mono ? 'font-mono text-xs' : ''}`}>{v}</span>
    </div>
  );
}

function ExtLink({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="rounded-xl border border-line px-3 py-2 text-xs font-medium text-white/80 transition hover:border-white/30 hover:text-white">
      {children} ↗
    </a>
  );
}

// Skin ma'lumotlari oynasi
function SkinModal({ it, sell, onClose }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const legacy = !it.priceSource; // manba saqlanmagan (eski ariza yoki eski inventar keshi)
  const src = SOURCE[it.priceSource];
  const uzs = Math.round((it.offer || 0) * (sell.usdUzs || 12700));

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center p-4" role="dialog" aria-modal="true">
      <div onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div className="card relative max-h-[90vh] w-full max-w-lg overflow-y-auto p-0">
        <div
          className="relative grid h-48 place-items-center"
          style={{ background: `radial-gradient(60% 70% at 50% 55%, ${it.rarityColor || '#ffffff'}33, transparent 70%)` }}
        >
          {it.icon ? <img src={it.icon} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} className="max-h-40 max-w-[80%] object-contain drop-shadow-[0_10px_25px_rgba(0,0,0,0.6)]" /> : <Svg d={Icon.image} className="h-8 w-8 text-muted" />}
          <button onClick={onClose} aria-label="Yopish" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg border border-line bg-ink/60 text-white/80 hover:text-white">
            <Svg d={Icon.close} className="h-4 w-4" />
          </button>
          {it.rarityColor && <span className="absolute inset-x-0 bottom-0 h-1" style={{ background: it.rarityColor }} />}
        </div>

        <div className="p-5">
          <h3 className="text-lg font-bold leading-snug">{it.name}</h3>
          <div className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
            {it.exterior && <span className="rounded-md bg-white/10 px-2 py-0.5">{it.exterior}</span>}
            {it.rarity && <span className="rounded-md px-2 py-0.5" style={{ background: `${it.rarityColor}22`, color: it.rarityColor }}>{it.rarity}</span>}
            {it.type && <span className="rounded-md bg-white/10 px-2 py-0.5">{it.type}</span>}
            {it.tradable === false && <span className="rounded-md bg-rose-400/15 px-2 py-0.5 text-rose-300">Trade qilib bo'lmaydi</span>}
          </div>

          <div className="mt-4 rounded-2xl border border-line p-4">
            <div className="label mb-1">Narx qayerdan</div>
            {legacy ? (
              <p className="text-sm text-muted">Manba saqlanmagan (eski ariza). Bunda ham narx Skinport va LIS-Skins'dagi eng arzonidan olingan (Steam emas).</p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${it.priceSource === 'client' ? 'border-rose-400/40 text-rose-300' : 'border-accent/40 text-accent'}`}>{src?.label || it.priceSource}</span>
                  <span className="text-xs text-muted">{it.verified ? 'Server inventardan tekshirdi' : 'Tekshirilmagan'}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">{src?.note}</p>
              </>
            )}
            <div className="mt-3 divide-y divide-line">
              <Row k="Skinport" v={som(it.skinportUsd, sell.usdUzs)} />
              <Row k="LIS-Skins" v={som(it.lisUsd, sell.usdUzs)} />
              <Row k="Asos (bozor) narxi" v={<b>{som(it.market, sell.usdUzs)}</b>} />
              <Row k={`Sotuvchiga taklif (${sell.pct}%)`} v={<b className="text-accent">{formatPrice(uzs)}</b>} />
            </div>
          </div>

          <div className="mt-4 divide-y divide-line">
            <Row k="Asset ID" v={it.assetid || '—'} mono />
            <Row k="Market nomi" v={it.marketHashName || it.name} />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {it.assetid && <ExtLink href={invUrl(sell.steamid, it)}>Inventarda ko'rish</ExtLink>}
            <ExtLink href={marketUrl(it)}>Steam Market</ExtLink>
            <ExtLink href={skinportUrl(it)}>Skinport</ExtLink>
            <ExtLink href={lisUrl(it)}>LIS-Skins</ExtLink>
            {it.inspect && <ExtLink href={it.inspect}>O'yinda ko'rish</ExtLink>}
          </div>
        </div>
      </div>
    </div>
  );
}

function SellCard({ s, canEdit, onUpdate, busy, onSkin, checked, onCheck }) {
  const [open, setOpen] = useState(s.status === 'new');
  const tg = tgLink(s.tg);
  const credited = Boolean(s.credited);
  const items = s.items || [];
  const accent = STATUS[s.status]?.dot || 'bg-amber-400';
  const locked = Boolean(s.credited?.frozen && !s.released); // muzlatilgan pul bor — o'chirilmaydi

  const act = async (status, credit = false) => {
    if (credit && !(await ask(`${formatPrice(s.sumUzs)} foydalanuvchi MUZLATILGAN balansiga tushirilsinmi?\nSkin haqiqatan qabul qilinganini tekshirdingizmi? Keyinroq "Muzdan chiqarish" bosasiz.`, { ok: 'Tushirish' }))) return;
    if (status === 'rejected' && !(await ask('Ariza rad etilsinmi?', { ok: 'Rad etish', danger: true }))) return;
    onUpdate(s.id, status, credit);
  };

  return (
    <div className="card relative overflow-hidden">
      <span className={`absolute inset-y-0 left-0 w-1 ${accent}`} />
      <div className="flex items-center">
      {canEdit && (
        <label className="flex flex-none cursor-pointer items-center self-stretch pl-5 pr-1" title={locked ? "Avval muzdan chiqaring" : "Tanlash"}>
          <input type="checkbox" checked={checked} disabled={locked} onChange={() => onCheck(s.id)} aria-label={`Arizani tanlash ${s.id}`} className="h-4 w-4 accent-rose-500 disabled:opacity-30" />
        </label>
      )}
      <button onClick={() => setOpen((v) => !v)} className="flex min-w-0 flex-1 items-center gap-4 p-4 pl-4 text-left transition hover:bg-white/[0.02]">
        <div className="hidden flex-none -space-x-4 sm:flex">
          {items.slice(0, 3).map((it, i) => (
            <Thumb key={i} it={it} className="h-12 w-16 bg-panel" />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge status={s.status} />
            {credited && (
              <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                {s.credited.frozen && !s.released ? 'Muzlatilgan' : 'Balansga tushdi'}
              </span>
            )}
            <span className="font-mono text-[11px] text-muted">#{s.id}</span>
          </div>
          <div className="mt-1 truncate text-sm font-semibold">{s.name || s.steamid}</div>
          <div className="text-xs text-muted">{when(s.createdAt)} · {items.length} ta skin · {PAYOUT[s.payout] || s.payout}</div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold tracking-tight">{formatPrice(s.sumUzs)}</div>
        </div>
        <Svg d={Icon.chevron} className={`h-4 w-4 flex-none text-muted transition ${open ? 'rotate-180' : ''}`} />
      </button>
      </div>

      {open && (
        <div className="border-t border-line p-4 pl-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-white/[0.02] p-4">
              <div className="label mb-2">Sotuvchi</div>
              <div className="space-y-1.5 text-sm">
                {s.profileUrl && <a href={s.profileUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-accent hover:underline">Steam profil ↗</a>}
                <div className="font-mono text-[11px] text-muted">SteamID {s.steamid}</div>
                {s.phone && <div className="flex items-center gap-2"><span className="text-muted">Tel</span><a href={`tel:${s.phone}`} className="hover:underline">{s.phone}</a></div>}
                {s.tg && <div className="flex items-center gap-2"><span className="text-muted">TG</span>{tg ? <a href={tg} target="_blank" rel="noreferrer" className="hover:underline">{s.tg}</a> : s.tg}</div>}
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-white/[0.02] p-4">
              <div className="label mb-2">To'lov</div>
              <div className="text-sm font-medium">{PAYOUT[s.payout] || s.payout} · {s.pct}% bozor narxidan</div>
              <div className="mt-1.5 space-y-0.5 text-xs text-muted">
                <div>Kurs: 1$ = {Number(s.usdUzs || 0).toLocaleString('ru-RU')} so'm</div>
                <div>{TG[s.telegram] || TG.pending}</div>
                {credited && <div className="text-emerald-300">Tushirildi{s.credited.frozen ? ' (muzlatilgan)' : ''}: {formatPrice(s.credited.amount)} · {when(s.credited.at)} · {s.credited.by}</div>}
                {s.released && <div className="text-emerald-300">Muzdan chiqarildi: {formatPrice(s.released.amount)} · {when(s.released.at)} · {s.released.by}</div>}
              </div>
            </div>
          </div>

          <div className="mb-2 mt-4 flex items-center justify-between">
            <span className="label">Skinlar</span>
            <span className="text-[11px] text-muted">Batafsil uchun skinni bosing</span>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
            {items.map((it, i) => (
              <button
                key={`${it.assetid}-${i}`}
                onClick={() => onSkin(it, s)}
                className="group flex w-full min-w-0 items-center gap-3 rounded-2xl border border-line bg-white/[0.02] p-2.5 text-left transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.04]"
              >
                <Thumb it={it} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{it.name}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                    {it.exterior && <span>{it.exterior}</span>}
                    {it.priceSource && <span className="rounded bg-white/10 px-1.5 text-white/70">{SOURCE[it.priceSource]?.label || it.priceSource}</span>}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold">{som(it.offer, s.usdUzs)}</div>
                  <div className="text-[11px] text-muted">bozor {som(it.market, s.usdUzs)}</div>
                </div>
                <Svg d={Icon.chevron} className="h-4 w-4 -rotate-90 text-muted transition group-hover:text-white" />
              </button>
            ))}
          </div>

          {(s.history || []).length > 0 && (
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
              {s.history.map((h, i) => (
                <span key={i}>{when(h.at)} — {STATUS[h.status]?.label || h.status} ({h.by})</span>
              ))}
            </div>
          )}

          {canEdit && s.credited?.frozen && !s.released && (
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
              <button
                disabled={busy}
                onClick={async () => {
                  if (!(await ask(`${formatPrice(s.credited.amount)} muzlatilgan balansdan haqiqiy balansga o'tkazilsinmi?\nSteam savdosi bekor qilinmaganini tekshirdingizmi?`, { ok: "O'tkazish" }))) return;
                  onUpdate(s.id, s.status, false, 'release');
                }}
                className="btn-primary text-sm disabled:opacity-50"
              >
                Muzdan chiqarish ({formatPrice(s.credited.amount)})
              </button>
              <span className="text-xs text-muted">Savdo yakunlangan. Pul ishlatilishi uchun muzdan chiqaring.</span>
            </div>
          )}

          {canEdit && s.status !== 'paid' && s.status !== 'rejected' && (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
              {s.status === 'new' && s.tradeUrl && (
                <>
                  <a href={offerUrl(s)} target="_blank" rel="noreferrer" className="btn-primary text-sm">Skinni so'rash ↗</a>
                  <a href="/oxy-trade.user.js" target="_blank" rel="noreferrer" className="self-center text-xs text-muted underline hover:text-white" title="Avval Tampermonkey kengaytmasi o'rnatilgan bo'lsin">Skin o'zi tanlanmayaptimi? Skriptni o'rnating</a>
                </>
              )}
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
              <button disabled={busy} onClick={() => act('rejected')} className="ml-auto rounded-xl border border-rose-400/40 px-4 py-2 text-sm font-medium text-rose-300 transition hover:bg-rose-400/10 disabled:opacity-50">Rad etish</button>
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
  const [skin, setSkin] = useState(null); // { it, sell }
  const [picked, setPicked] = useState(() => new Set()); // o'chirish uchun tanlanganlar
  const togglePick = (id) =>
    setPicked((p) => {
      const n = new Set(p);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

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

  async function onUpdate(id, status, credit, action) {
    setBusy(true);
    try {
      const r = await fetch('/api/admin/sells', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status, credit, action }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'failed');
      setSells((list) => list.map((s) => (s.id === id ? d.sell : s)));
    } catch (e) {
      notice(`Xato: ${e.message}`);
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

  // faqat ekranda ko'rinib turganlari o'chiriladi (filtr o'zgarsa, yashiringan tanlov hisoblanmaydi)
  const pickable = shown.filter((s) => !(s.credited?.frozen && !s.released));
  const selected = pickable.filter((s) => picked.has(s.id));
  const allPicked = pickable.length > 0 && selected.length === pickable.length;

  async function removeSelected() {
    const open = selected.filter((s) => s.status === 'new' || s.status === 'accepted').length;
    const warn = open ? `\nShulardan ${open} tasi hali yakunlanmagan.` : '';
    if (!(await ask(`${selected.length} ta ariza butunlay o'chirilsinmi?${warn}\nQaytarib bo'lmaydi. Foydalanuvchiga xabar bormaydi.`, { ok: "O'chirish", danger: true }))) return;
    setBusy(true);
    try {
      const r = await fetch('/api/admin/sells', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selected.map((s) => s.id) }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'failed');
      const gone = new Set(d.deleted);
      setSells((list) => list.filter((s) => !gone.has(s.id)));
      setPicked(new Set());
    } catch (e) {
      notice(`Xato: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  const unpaid = (sells || []).filter((s) => s.status === 'new' || s.status === 'accepted').reduce((a, s) => a + (s.sumUzs || 0), 0);
  const paidSum = (sells || []).filter((s) => s.status === 'paid').reduce((a, s) => a + (s.sumUzs || 0), 0);

  const Stat = ({ label, value, sub, cls = '' }) => (
    <div className="card p-4">
      <div className="label">{label}</div>
      <div className={`mt-1.5 text-2xl font-bold tracking-tight ${cls}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );

  return (
    <div>
      <p className="max-w-3xl text-sm leading-relaxed text-muted">
        "Sotish" sahifasidan kelgan arizalar. Skin avtomatik olinmaydi va pul avtomatik tushmaydi: skinni Steam trade orqali qabul qilgach, shu yerda belgilang.
        Narx Skinport va LIS-Skins eng arzonidan olinadi (Steam bozoridan emas).
        {!canEdit && " Sizda faqat ko'rish huquqi bor."}
      </p>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Jami arizalar" value={counts.all} />
        <Stat label="Kutilmoqda" value={counts.new + counts.accepted} sub={`${formatPrice(unpaid)} to'lanmagan`} cls="text-amber-300" />
        <Stat label="To'langan" value={counts.paid} sub={formatPrice(paidSum)} cls="text-emerald-300" />
        <Stat label="Rad etilgan" value={counts.rejected} />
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

      {canEdit && pickable.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3 pl-5">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-white/80">
            <input type="checkbox" checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(pickable.map((s) => s.id)))} className="h-4 w-4 accent-rose-500" />
            Hammasini tanlash
          </label>
          {selected.length > 0 && (
            <button disabled={busy} onClick={removeSelected} className="ml-auto rounded-xl border border-rose-400/40 px-4 py-2 text-sm font-medium text-rose-300 transition hover:bg-rose-400/10 disabled:opacity-50">
              O'chirish ({selected.length})
            </button>
          )}
        </div>
      )}

      <div className="mt-4 space-y-3">
        {err && <p className="text-sm text-rose-400">{err}</p>}
        {!sells && !err && <div className="h-24 animate-pulse rounded-2xl bg-white/5" />}
        {sells && shown.length === 0 && (
          <div className="card p-8 text-center text-sm text-muted">
            {counts.all === 0 ? "Hali ariza yo'q." : 'Mos ariza topilmadi.'}
          </div>
        )}
        {shown.map((s) => (
          <SellCard key={s.id} s={s} canEdit={canEdit} onUpdate={onUpdate} busy={busy} onSkin={(it, sell) => setSkin({ it, sell })} checked={picked.has(s.id)} onCheck={togglePick} />
        ))}
      </div>

      {skin && <SkinModal it={skin.it} sell={skin.sell} onClose={() => setSkin(null)} />}
    </div>
  );
}
