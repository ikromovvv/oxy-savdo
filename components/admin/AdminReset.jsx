'use client';

// "0 dan boshlash": avval zaxira fayl yuklanadi, keyin tasdiq so'zi bilan tozalanadi
import { useState } from 'react';

export default function AdminReset() {
  const [data, setData] = useState(null);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function backup() {
    setBusy(true);
    setMsg('');
    try {
      const r = await fetch('/api/admin/reset', { cache: 'no-store' });
      if (!r.ok) throw new Error();
      const d = await r.json();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
      a.download = `oxy-zaxira-${d.at.slice(0, 19).replace(/:/g, '-')}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      setData(d);
    } catch {
      setMsg("Zaxira nusxani olib bo'lmadi — hech narsa o'chirilmadi.");
    }
    setBusy(false);
  }

  async function wipe() {
    setBusy(true);
    const r = await fetch('/api/admin/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: word }) }).catch(() => null);
    setMsg(r?.ok ? "Tayyor: savdolar va balanslar 0 bo'ldi." : "Tozalab bo'lmadi, sahifani yangilab tekshiring.");
    if (r?.ok) {
      setData(null);
      setWord('');
    }
    setBusy(false);
  }

  const withMoney = data?.wallets.filter((w) => Number(w.balance) > 0) || [];
  return (
    <div className="card max-w-xl space-y-4 p-5">
      <h2 className="text-lg font-semibold">0 dan boshlash</h2>
      <p className="text-sm text-muted">Barcha buyurtmalar va sotish arizalari o'chadi, hamma foydalanuvchining balansi (muzlatilgani ham) 0 bo'ladi. Chat xabarlari va sharhlar qoladi.</p>
      <button type="button" onClick={backup} disabled={busy} className="btn-ghost disabled:opacity-50">1. Zaxira nusxani yuklab olish</button>
      {data && (
        <div className="space-y-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4">
          <p className="text-sm">
            O'chadi: <b>{data.orders.length}</b> buyurtma, <b>{data.sells.length}</b> ariza. Balansi nollanadi: <b>{withMoney.length}</b> ta hisob, jami{' '}
            <b>{withMoney.reduce((s, w) => s + Number(w.balance), 0).toLocaleString('ru-RU')} so'm</b>.
          </p>
          <label className="block text-xs text-muted">
            2. Tasdiqlash uchun TOZALASH deb yozing
            <input value={word} onChange={(e) => setWord(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-panel px-3 py-2 text-sm text-white outline-none" />
          </label>
          <button type="button" onClick={wipe} disabled={busy || word !== 'TOZALASH'} className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">3. Hammasini 0 qilish</button>
        </div>
      )}
      {msg && <p className="text-sm">{msg}</p>}
    </div>
  );
}
