'use client';

// Chatdagi buyurtma xabari ostida: joriy holat va keyingi qadam tugmalari
import { useCallback, useEffect, useState } from 'react';
import DealThumb from '../DealThumb';
import { ask } from '@/lib/dialog';
import LisSendModal from './LisSendModal';

import { autoCancelled } from '@/lib/dealTime';

const LABEL = { new: 'Yangi', pending: "To'lov kutilmoqda", paid: "To'landi", fulfilling: 'Yuborilmoqda', sent: 'Yuborildi', done: 'Yakunlandi', cancelled: 'Bekor qilindi', refunded: 'Qaytarildi' };
const NEXT = { new: ['paid', 'cancelled'], pending: ['paid', 'cancelled'], paid: ['sent', 'cancelled'], fulfilling: ['sent', 'cancelled'], sent: ['done'] };
const ACTION = { paid: "To'lov keldi", sent: 'Skin yubordim', done: 'Yakunlash', cancelled: 'Bekor qilish' };

export default function OrderActions({ orderRef }) {
  const [order, setOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false); // LIS oynasi

  const load = useCallback(
    () =>
      fetch(`/api/admin/orders/${encodeURIComponent(orderRef)}?images=1`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => d.order && setOrder(d.order))
        .catch(() => {}),
    [orderRef]
  );
  useEffect(() => {
    load();
  }, [load]);

  async function set(status) {
    if (!(await ask(`${orderRef}: «${ACTION[status]}» tasdiqlansinmi?`, { danger: status === 'cancelled' }))) return;
    setBusy(true);
    setErr('');
    const r = await fetch(`/api/admin/orders/${order.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) }).catch(() => null);
    if (!r?.ok) setErr("Saqlab bo'lmadi");
    await load();
    setBusy(false);
  }

  if (!order) return null;
  const hasSkins = (order.items || []).some((i) => i.kind === 'skin');
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <div className="flex w-full flex-wrap gap-1.5">
        {(order.items || []).slice(0, 12).map((it, i) => <DealThumb key={i} src={it.image} className="h-14 w-[72px]" />)}
      </div>
      <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold">{LABEL[order.status] || order.status}</span>
      {/* muddati o'tib bekor bo'lganga ham pul kelishi mumkin */}
      {(autoCancelled(order) ? ['paid'] : NEXT[order.status] || []).map((s) => (
        <button key={s} type="button" disabled={busy} onClick={() => (s === 'sent' && hasSkins ? setSending(true) : set(s))} className={`rounded-full px-2.5 py-1 text-[11px] font-semibold disabled:opacity-50 ${s === 'cancelled' ? 'border border-rose-500/50 text-rose-300' : 'bg-white text-ink'}`}>
          {ACTION[s]}
        </button>
      ))}
      {order.status === 'sent' && order.fulfillment?.provider === 'lis' && (
        <button type="button" onClick={() => setSending(true)} className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold">LIS holati</button>
      )}
      {sending && (
        <LisSendModal
          orderId={order.id}
          onClose={() => setSending(false)}
          onSent={load}
          onManual={['paid', 'fulfilling'].includes(order.status) ? () => { setSending(false); set('sent'); } : null}
        />
      )}
      {err && <span className="text-[11px] text-rose-400">{err}</span>}
    </div>
  );
}
