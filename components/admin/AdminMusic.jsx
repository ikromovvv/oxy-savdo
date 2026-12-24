'use client';

// Musiqa kitlariga audio/video yuklash: fayl (MP3 yoki MP4) yoki YouTube havolasi. Har o'zgarish darhol saqlanadi.
import { useEffect, useState } from 'react';
import { inputCls } from './ui';
import { Intro } from './Form';

export default function AdminMusic({ upload }) {
  const [data, setData] = useState(null);
  const [q, setQ] = useState('');
  const [onlyEmpty, setOnlyEmpty] = useState(false);
  const [links, setLinks] = useState({});
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/admin/music', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setMsg("Yuklab bo'lmadi"));
  }, []);

  async function save(name, url) {
    setMsg('Saqlanmoqda…');
    const r = await fetch('/api/admin/music', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, url }) }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    if (!r?.ok) return setMsg(d?.error || "Saqlab bo'lmadi");
    setData((s) => ({ ...s, media: d.media }));
    setLinks((l) => ({ ...l, [name]: '' }));
    setMsg(url ? 'Saqlandi ✓' : "O'chirildi");
  }

  async function pickFile(name, e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setMsg('Yuklanmoqda…');
      await save(name, await upload(file, (p) => setMsg(`Yuklanmoqda: ${p}%`)));
    } catch (err) {
      setMsg(err.message);
    }
  }

  if (!data) return <p className="text-sm text-muted">{msg || 'Yuklanmoqda…'}</p>;
  const done = Object.keys(data.media).length;
  const list = data.names.filter((n) => n.toLowerCase().includes(q.trim().toLowerCase()) && (!onlyEmpty || !data.media[n]));

  return (
    <div className="space-y-4">
      <Intro title="Musiqa kitlari" text="Har bir kitga MP3/MP4 fayl (15 MB gacha) yuklang yoki YouTube havolasini qo'ying. Saytda «Eshitish» bosilganda shu chiqadi." href="/skinlar" />
      <div className="card space-y-3 p-4">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Kit nomi bo'yicha qidirish" className={inputCls} />
        <label className="flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={onlyEmpty} onChange={(e) => setOnlyEmpty(e.target.checked)} /> Faqat musiqasi yo'qlari
        </label>
        <p className="text-xs text-muted">Yuklangan: {done} / {data.names.length}</p>
      </div>
      {msg && <p className="sticky top-2 z-20 rounded-xl border border-line bg-panel px-4 py-2 text-xs font-semibold">{msg}</p>}

      {list.slice(0, 40).map((name) => {
        const value = data.media[name];
        return (
          <div key={name} className="card space-y-3 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate text-sm font-bold">{name.replace('Music Kit | ', '')}</span>
              {value && <button type="button" onClick={() => save(name, '')} className="flex-none text-xs text-rose-400 hover:underline">O'chirish</button>}
            </div>
            {value?.startsWith('yt:') && <a href={`https://youtu.be/${value.slice(3)}`} target="_blank" rel="noopener noreferrer" className="block text-xs text-emerald-300 underline">YouTube havolasi qo'yilgan</a>}
            {value && !value.startsWith('yt:') && <video src={value} controls preload="none" className="h-12 w-full" />}
            <div className="flex flex-wrap gap-2">
              <label className="btn-primary cursor-pointer text-sm">
                Fayl yuklash
                <input type="file" accept="audio/mpeg,audio/mp4,video/mp4,video/webm" className="hidden" onChange={(e) => pickFile(name, e)} />
              </label>
              <input value={links[name] || ''} onChange={(e) => setLinks((l) => ({ ...l, [name]: e.target.value }))} placeholder="yoki YouTube havolasi" className={`${inputCls} min-w-0 flex-1`} />
              <button type="button" disabled={!links[name]} onClick={() => save(name, links[name])} className="rounded-xl border border-line px-4 text-sm font-semibold disabled:opacity-40">Saqlash</button>
            </div>
          </div>
        );
      })}
      {list.length > 40 && <p className="text-center text-xs text-muted">Yana {list.length - 40} ta bor. Qidiruv orqali toping.</p>}
    </div>
  );
}
