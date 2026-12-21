'use client';

// Chatdagi sotish arizasi ostida: skinlar rasmi, holati va keyingi qadam tugmalari
import { useCallback, useEffect, useState } from 'react';
import DealThumb from '../DealThumb';
import { formatPrice } from '@/lib/products';
import { ask } from '@/lib/dialog';
import { offerUrl } from '@/lib/sellOffer';

const LABEL = { new: 'Yangi', accepted: 'Skin qabul qilindi', paid: "To'landi", rejected: 'Rad etildi' };

export default function SellThumbs({ sellId }) {
  const [sell, setSell] = useState(null);
  const [canEdit, setCanEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(
    () =>
      fetch('/api/admin/sells', { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          setSell(d.sells?.find((s) => s.id === sellId) || null);
          setCanEdit(Boolean(d.canEdit));
        })
        .catch(() => {}),
    [sellId]
  );
  useEffect(() => {
    load();
  }, [load]);

  async function patch(question, body) {
    if (!(await ask(`#${sellId}: ${question}`, { danger: body.status === 'rejected' }))) return;
    setBusy(true);
    setErr('');
    const r = await fetch('/api/admin/sells', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: sellId, ...body }) }).catch(() => null);
    if (!r?.ok) setErr("Saqlab bo'lmadi");
    await load();
    setBusy(false);
  }

  if (!sell) return null;
  const open = sell.status === 'new' || sell.status === 'accepted';
  const frozen = sell.credited?.frozen && !sell.released;
  const toBalance = sell.payout === 'balance';
  const btn = 'rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-ink disabled:opacity-50';
  return (
    <div className="mt-2">
      <div className="flex flex-wrap gap-1.5">
        {(sell.items || []).slice(0, 12).map((it, i) => <DealThumb key={i} src={it.icon} className="h-14 w-[72px]" />)}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold">{frozen ? 'Pul muzlatilgan' : LABEL[sell.status] || sell.status}</span>
        {canEdit && sell.status === 'new' && sell.tradeUrl && (
          <a href={offerUrl(sell)} target="_blank" rel="noreferrer" className={btn}>Skinni so'rash ↗</a>
        )}
        {canEdit && sell.status === 'new' && (
          <button type="button" disabled={busy} className={btn} onClick={() => patch('skin Steam orqali qabul qilindimi?', { status: 'accepted' })}>Skin qabul qildim</button>
        )}
        {canEdit && open && (
          <button
            type="button"
            disabled={busy}
            className={btn}
            onClick={() => patch(toBalance ? `${formatPrice(sell.sumUzs)} muzlatilgan balansga tushirilsinmi? Skin qabul qilinganini tekshiring.` : "to'lov sotuvchiga o'tkazildimi?", { status: 'paid', credit: toBalance })}
          >
            {toBalance ? 'Balansga tushirish' : "To'lov qildim"}
          </button>
        )}
        {canEdit && frozen && (
          <button type="button" disabled={busy} className={btn} onClick={() => patch(`${formatPrice(sell.credited.amount)} haqiqiy balansga o'tkazilsinmi?`, { action: 'release' })}>Muzdan chiqarish</button>
        )}
        {canEdit && open && (
          <button type="button" disabled={busy} className="rounded-full border border-rose-500/50 px-2.5 py-1 text-[11px] font-semibold text-rose-300 disabled:opacity-50" onClick={() => patch('ariza rad etilsinmi?', { status: 'rejected' })}>Rad etish</button>
        )}
        {err && <span className="text-[11px] text-rose-400">{err}</span>}
      </div>
    </div>
  );
}
