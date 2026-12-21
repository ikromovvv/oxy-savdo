'use client';

// Avto javoblar: salomlashuv, buyurtma/ariza javobi, kalit so'zli javoblar
import { useEffect, useState } from 'react';

const FIXED = [
  ['greeting', 'Salomlashuv', "Mijoz yozganda, oxirgi 24 soatda hech qanday javob bo'lmagan bo'lsa."],
  ['order', "Buyurtma qabul qilinganda", 'Mijoz skin sotib olishga buyurtma berganda.'],
  ['sell', 'Sotish arizasi kelganda', 'Mijoz skin sotishga ariza yuborganda.'],
];
const box = 'w-full rounded-xl border border-line bg-white/5 px-3 py-2 text-sm outline-none focus:border-white/30';

export default function AdminAutoReply({ onSaved }) {
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/admin/autoreply', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setS(d.settings))
      .catch(() => setMsg("Sozlamalarni yuklab bo'lmadi"));
  }, []);

  if (!s) return <p className="text-sm text-muted">{msg || 'Yuklanmoqda…'}</p>;

  const fixed = (k, patch) => setS({ ...s, [k]: { ...s[k], ...patch } });
  const rule = (id, patch) => setS({ ...s, rules: s.rules.map((r) => (r.id === id ? { ...r, ...patch } : r)) });

  async function save() {
    setBusy(true);
    setMsg('');
    const r = await fetch('/api/admin/autoreply', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ settings: s }) }).catch(() => null);
    if (r?.ok) {
      setS((await r.json()).settings);
      setMsg('Saqlandi');
      onSaved?.();
    } else setMsg("Saqlab bo'lmadi");
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">

      {FIXED.map(([k, title, hint]) => (
        <div key={k} className="card space-y-2 p-4">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={s[k].on} onChange={(e) => fixed(k, { on: e.target.checked })} />
            {title}
          </label>
          <p className="text-xs text-muted">{hint}</p>
          <textarea rows={3} maxLength={1000} value={s[k].text} onChange={(e) => fixed(k, { text: e.target.value })} className={box} />
        </div>
      ))}

      <div className="card space-y-3 p-4">
        <div className="text-sm font-semibold">Kalit so'zli va tayyor javoblar</div>
        <p className="text-xs text-muted">
          Mijoz xabarida kalit so'z bo'lsa, javob o'zi ketadi — bir odamga kuniga bitta avto javob (so'zlarni vergul bilan ajrating). Kalit so'z bo'sh qolsa, javob faqat siz uchun. Chatda «/» yozsangiz hamma javoblar ro'yxati chiqadi.
        </p>
        {s.rules.map((r) => (
          <div key={r.id} className="space-y-2 rounded-xl border border-line p-3">
            <input value={r.cmd || ''} maxLength={30} onChange={(e) => rule(r.id, { cmd: e.target.value })} placeholder="Buyruq: narx (chatda /narx)" className={box} />
            <input value={r.keywords} maxLength={300} onChange={(e) => rule(r.id, { keywords: e.target.value })} placeholder="Kalit so'zlar: narx, qancha" className={box} />
            <textarea rows={2} value={r.text} maxLength={1000} onChange={(e) => rule(r.id, { text: e.target.value })} placeholder="Javob matni" className={box} />
            <button type="button" onClick={() => setS({ ...s, rules: s.rules.filter((x) => x.id !== r.id) })} className="text-xs text-rose-300 underline">O'chirish</button>
          </div>
        ))}
        <button type="button" onClick={() => setS({ ...s, rules: [...s.rules, { id: `r${Date.now()}`, cmd: '', keywords: '', text: '' }] })} className="btn-ghost text-sm">+ Javob qo'shish</button>
      </div>

      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={busy} className="btn-primary text-sm disabled:opacity-50">Saqlash</button>
        {msg && <span className="text-sm text-muted">{msg}</span>}
      </div>
    </div>
  );
}
