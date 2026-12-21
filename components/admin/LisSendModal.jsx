'use client';

// «Skin yubordim» oynasi: xaridor trade-linki, skinlar narxi va LIS orqali yuborish
import { useCallback, useEffect, useState } from 'react';
import { ask } from '@/lib/dialog';
import CopyText from '../CopyText';

const STATE = { processing: 'tayyorlanmoqda', sent: 'trade taklif yuborildi', done: 'qabul qilindi', error: 'xato' };
const usd = (n) => `$${Number(n).toFixed(2)}`;
const som = (n) => `${Math.round(n).toLocaleString('ru-RU')} so'm`;

export default function LisSendModal({ orderId, onClose, onManual, onSent }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState(null); // null — tahrirlanmayapti

  const load = useCallback(
    () =>
      fetch(`/api/admin/orders/${orderId}/lis`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => (d.ok ? setData(d) : setErr(d.error || "Yuklab bo'lmadi")))
        .catch(() => setErr("Yuklab bo'lmadi")),
    [orderId]
  );
  useEffect(() => {
    load();
  }, [load]);

  const units = data?.units || [];
  const toBuy = units.filter((u) => !u.bought || u.state === 'error');
  const priced = toBuy.every((u) => u.costUsd > 0);
  const total = toBuy.reduce((s, u) => s + (u.costUsd || 0), 0);
  const paid = toBuy.reduce((s, u) => s + u.paidUzs, 0);
  const loss = total * (data?.rate || 0) > paid;
  const enough = data?.balance >= total;
  const can = data?.configured && data.tradeUrl && toBuy.length > 0 && priced && enough;

  async function send() {
    const warn = loss ? `\nDiqqat: tannarx ${som(total * data.rate)}, mijoz to'lagani ${som(paid)} — zarar!` : '';
    if (!(await ask(`LIS balansidan ${usd(total)} yechiladi va ${toBuy.length} ta skin xaridorga yuboriladi.${warn}`, { ok: 'Sotib olib yuborish', danger: true }))) return;
    setBusy(true);
    setErr('');
    const r = await fetch(`/api/admin/orders/${orderId}/lis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expected: Object.fromEntries(toBuy.map((u) => [u.key, u.costUsd])) }),
    }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!d?.ok) setErr(d?.error || "Javob kelmadi. Qayta bosishdan oldin oynani yopib-ochib holatni tekshiring.");
    await load();
    onSent?.();
    setBusy(false);
  }

  async function saveLink() {
    setBusy(true);
    setErr('');
    const r = await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tradeUrl: link }),
    }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (r?.ok) {
      setLink(null);
      await load();
      onSent?.();
    } else setErr(d?.error || "Saqlab bo'lmadi");
    setBusy(false);
  }

  async function copyLink() {
    await navigator.clipboard?.writeText(data.tradeUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-3 text-left text-white backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-label="Skinni yuborish" className="dialog-in admin-scroll max-h-full w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-panel p-5 sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold">Skinni yuborish {data?.ref}</h3>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Yopish" className="grid h-9 w-9 place-items-center rounded-lg border border-line text-white/80 disabled:opacity-40">✕</button>
        </div>

        {!data ? (
          <p className="py-6 text-sm text-muted">{err || 'Yuklanmoqda…'}</p>
        ) : (
          <div className="mt-4 space-y-3 text-sm">
            <div>
              <div className="label mb-1">Xaridorning trade-linki</div>
              {link === null && data.tradeUrl ? (
                <>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                    {/* to'liq ko'rinsin — qatorga sig'masa pastga o'tadi */}
                    <div className="min-w-0 flex-1 select-all break-all rounded-xl border border-line bg-white/5 px-3 py-2.5 text-sm leading-relaxed">{data.tradeUrl}</div>
                    <button type="button" onClick={copyLink} className="btn-ghost flex-none text-sm">{copied ? 'Nusxalandi ✓' : 'Nusxalash'}</button>
                  </div>
                  <button type="button" onClick={() => setLink('')} disabled={busy} className="mt-1.5 text-xs text-muted underline hover:text-white">Linkni almashtirish</button>
                </>
              ) : (
                <div className="space-y-2">
                  {!data.tradeUrl && <p className="text-rose-300">Trade-link yo'q — mijozdan chatda so'rang.</p>}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input value={link || ''} onChange={(e) => setLink(e.target.value)} placeholder="https://steamcommunity.com/tradeoffer/new/?partner=…" aria-label="Yangi trade-link" className="min-w-0 flex-1 rounded-xl border border-line bg-white/5 px-3 py-2.5 text-base outline-none sm:text-sm" />
                    <button type="button" onClick={saveLink} disabled={busy || !link?.trim()} className="btn-ghost flex-none text-sm disabled:opacity-40">Saqlash</button>
                    {data.tradeUrl && <button type="button" onClick={() => setLink(null)} disabled={busy} className="btn-ghost flex-none text-sm">Bekor</button>}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              {units.map((u) => (
                <div key={u.key} className="rounded-xl border border-line bg-white/[0.02] p-3">
                  <div className="font-medium"><CopyText text={u.name} /></div>
                  <div className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs text-muted">
                    <span>Mijoz to'lagan: {som(u.paidUzs)}</span>
                    {data.configured && <span>{u.costUsd > 0 ? `LIS: ${usd(u.costUsd)} (${som(u.costUsd * data.rate)})` : u.bought ? '' : 'LIS: hozir mavjud emas'}</span>}
                  </div>
                  {u.bought && <div className={`mt-1 text-xs ${u.state === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>Sotib olingan: {STATE[u.state] || u.state}{u.error ? ` — ${u.error}` : ''}</div>}
                </div>
              ))}
              {units.length === 0 && <p className="text-muted">Bu buyurtmada LIS orqali yuboriladigan skin yo'q.</p>}
            </div>

            {!data.configured && <p className="rounded-xl bg-amber-400/10 p-3 text-xs text-amber-200">Sizning akkauntingizga LIS API kaliti ulanmagan. Skinni qo'lda yuborib, pastdagi tugmani bosing.</p>}
            {data.configured && toBuy.length > 0 && (
              <p className="text-xs text-muted">
                LIS balansi: <b className={enough ? 'text-white' : 'text-rose-300'}>{usd(data.balance)}</b> · Xarid: <b className="text-white">{usd(total)}</b>
                {!enough && ' · balans yetmaydi'}
              </p>
            )}
            {data.configured && loss && <p className="text-xs text-rose-300">Diqqat: tannarx mijoz to'laganidan qimmat.</p>}
            {err && <p className="text-xs text-rose-300">{err}</p>}

            {data.configured && toBuy.length > 0 && (
              <button type="button" onClick={send} disabled={!can || busy} className="btn-primary w-full disabled:opacity-40">
                {busy ? 'Yuborilmoqda…' : `LIS orqali yuborish (${usd(total)})`}
              </button>
            )}
            {onManual && (
              <button type="button" onClick={onManual} disabled={busy} className="w-full rounded-xl border border-line px-4 py-2.5 text-xs font-semibold text-white/75 hover:bg-white/5 disabled:opacity-40">
                Qo'lda yubordim (LIS'siz)
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
