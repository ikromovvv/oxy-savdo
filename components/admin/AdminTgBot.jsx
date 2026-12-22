'use client';

// Telegram bot adminlari (Yordam sahifasida chiqadi)
import { useEffect, useState } from 'react';
import { Icon, Svg } from './ui';
import { Field, Intro, SaveBar } from './Form';

const COMMANDS = [
  ['/admin_qush @username Ism', "admin qo'shish"],
  ['/admin_ochir @username', "adminni o'chirish"],
  ['/admin', "ro'yxatni ko'rish"],
  ['/id', "username'i yo'q odam o'z raqamini biladi"],
];

export default function AdminTgBot() {
  const [data, setData] = useState(null);
  const [saved, setSaved] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/content?key=tgbot', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        const next = d.data ? { bot: d.data.bot, admins: d.data.admins || [] } : { bot: 'oxygensavdobot', admins: [] };
        setData(next);
        setSaved(JSON.stringify(next));
      })
      .catch(() => setMsg("Yuklab bo'lmadi"));
  }, []);

  if (!data) return <p className="text-sm text-muted">{msg || 'Yuklanmoqda…'}</p>;
  const edit = (next) => {
    setMsg('');
    setData(next);
  };
  const row = (i, patch) => edit({ ...data, admins: data.admins.map((a, n) => (n === i ? { ...a, ...patch } : a)) });

  async function save() {
    setMsg('Saqlanmoqda…');
    const lost = data.admins.filter((a) => a.name || a.username).length;
    const r = await fetch('/api/admin/content', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'tgbot', data }) }).catch(() => null);
    if (!r?.ok) return setMsg("Saqlab bo'lmadi");
    const next = (await r.json()).data;
    const bad = next.admins.length < lost;
    // noto'g'ri yozilgan qator o'chib ketmasin — formada qoldiramiz
    if (!bad) {
      setData(next);
      setSaved(JSON.stringify(next));
    }
    setMsg(bad ? "Saqlandi, lekin noto'g'ri yozilgan username qabul qilinmadi." : 'Saqlandi ✓');
  }

  return (
    <div className="space-y-4">
      <Intro title="Telegram bot adminlari" text="Bu ro'yxat «Yordam» sahifasida chiqadi. Botning o'zida qo'shilgan adminlar ham avtomatik chiqadi." href="/yordam" />

      <div className="card space-y-4 p-4 sm:p-5">
        <Field label="Bot username" value={data.bot} onChange={(v) => edit({ ...data, bot: v })} placeholder="oxygensavdobot" />
        <div>
          <div className="mb-2 text-xs font-semibold text-white/85">Saytda ko'rsatiladigan adminlar</div>
          <div className="space-y-2">
            {data.admins.length === 0 && <p className="rounded-xl border border-dashed border-white/15 px-3 py-4 text-center text-xs text-muted">Hali qo'lda qo'shilgan admin yo'q.</p>}
            {data.admins.map((a, i) => (
              <div key={i} className="flex flex-col gap-2 rounded-xl border border-line p-2 sm:flex-row sm:items-end">
                <div className="flex-1"><Field label="Ism" value={a.name} onChange={(v) => row(i, { name: v })} max={40} /></div>
                <div className="flex-1"><Field label="Telegram username" value={a.username} onChange={(v) => row(i, { username: v })} placeholder="@username" /></div>
                <button type="button" onClick={() => edit({ ...data, admins: data.admins.filter((_, n) => n !== i) })} aria-label="Adminni o'chirish" className="grid h-10 w-10 flex-none place-items-center self-end rounded-lg border border-rose-400/30 text-rose-300 hover:bg-rose-400/10"><Svg d={Icon.trash} className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => edit({ ...data, admins: [...data.admins, { name: '', username: '' }] })} className="btn-ghost mt-2 text-sm">+ Admin qo'shish</button>
        </div>
      </div>

      <div className="card p-4 sm:p-5">
        <h3 className="text-sm font-bold">Bot buyruqlari</h3>
        <p className="mt-1 text-xs text-muted">Admin savdo xabarlarini olishi uchun botga /start bosishi kerak.</p>
        <div className="mt-3 divide-y divide-line">
          {COMMANDS.map(([cmd, what]) => (
            <div key={cmd} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <code className="rounded-lg bg-white/10 px-2 py-1 text-xs">{cmd}</code>
              <span className="text-xs text-muted">{what}</span>
            </div>
          ))}
        </div>
      </div>

      <SaveBar dirty={JSON.stringify(data) !== saved} msg={msg} onSave={save} />
    </div>
  );
}
