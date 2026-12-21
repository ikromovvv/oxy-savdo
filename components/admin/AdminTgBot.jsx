'use client';

// Telegram bot adminlari (Yordam sahifasida chiqadi) va sotish uchun admin trade-linki
import { useEffect, useState } from 'react';
import { inputCls } from './ui';

export default function AdminTgBot() {
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/content?key=tgbot', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setData(d.data || { bot: 'oxygensavdobot', admins: [], tradeUrl: '' }))
      .catch(() => setMsg("Yuklab bo'lmadi"));
  }, []);

  if (!data) return <p className="text-sm text-muted">{msg || 'Yuklanmoqda…'}</p>;
  const row = (i, patch) => setData((d) => ({ ...d, admins: d.admins.map((a, n) => (n === i ? { ...a, ...patch } : a)) }));

  async function save() {
    setMsg('Saqlanmoqda…');
    const lost = data.admins.filter((a) => a.name || a.username).length;
    const r = await fetch('/api/admin/content', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'tgbot', data }) }).catch(() => null);
    if (!r?.ok) return setMsg("Saqlab bo'lmadi");
    const saved = (await r.json()).data;
    const bad = saved.admins.length < lost || (data.tradeUrl.trim() && !saved.tradeUrl);
    // noto'g'ri yozilgan qator o'chib ketmasin — formada qoldiramiz
    if (!bad) setData(saved);
    setMsg(bad ? "Saqlandi, lekin noto'g'ri yozilgan username yoki trade-link qabul qilinmadi." : 'Saqlandi ✓');
  }

  return (
    <section className="card space-y-2 p-4">
      <h2 className="text-lg font-semibold">Telegram bot adminlari</h2>
      <p className="text-xs text-muted">Saytdagi «Yordam» sahifasida chiqadi. Botning o'zida /admin_qush @username bilan qo'shilganlar ham avtomatik chiqadi.</p>
      <input value={data.bot} onChange={(e) => setData({ ...data, bot: e.target.value })} placeholder="Bot username (oxygensavdobot)" aria-label="Bot username" className={inputCls} />
      {data.admins.map((a, i) => (
        <div key={i} className="flex flex-col gap-2 sm:flex-row">
          <input value={a.name} onChange={(e) => row(i, { name: e.target.value })} placeholder="Ism" aria-label="Admin ismi" className={inputCls} />
          <input value={a.username} onChange={(e) => row(i, { username: e.target.value })} placeholder="@username" aria-label="Telegram username" className={inputCls} />
          <button type="button" onClick={() => setData({ ...data, admins: data.admins.filter((_, n) => n !== i) })} className="flex-none text-xs text-rose-400 underline">o'chirish</button>
        </div>
      ))}
      <button type="button" onClick={() => setData({ ...data, admins: [...data.admins, { name: '', username: '' }] })} className="btn-ghost text-sm">+ Admin qo'shish</button>
      <h3 className="pt-3 text-sm font-semibold">Sotilgan skin keladigan trade-link</h3>
      <p className="text-xs text-muted">Skin sotayotgan mijozga shu link ochiladi.</p>
      <input value={data.tradeUrl} onChange={(e) => setData({ ...data, tradeUrl: e.target.value })} placeholder="https://steamcommunity.com/tradeoffer/new/?partner=…&token=…" aria-label="Admin trade-linki" className={inputCls} />
      <div className="flex items-center gap-3">
        <button type="button" onClick={save} className="btn-primary text-sm">Saqlash</button>
        {msg && <span className="text-xs text-muted">{msg}</span>}
      </div>
    </section>
  );
}
