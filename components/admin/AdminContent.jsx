'use client';

// "Pul ishlash" sahifasi kartalari va burchakdagi e'lonni tahrirlash
import { useEffect, useState } from 'react';
import { inputCls } from './ui';
import AdminTgBot from './AdminTgBot';

const CHUNK = 512 * 1024;
const EMPTY_CARD = { title: '', text: '', button: '', href: '', image: '', video: '' };

async function uploadImage(file) {
  const form = new FormData();
  form.append('file', file);
  const r = await fetch('/api/admin/upload', { method: 'POST', body: form });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Rasm yuklanmadi');
  return d.url;
}

async function uploadVideo(file, onProgress) {
  if (!['video/mp4', 'video/webm'].includes(file.type) || file.size > 15 * 1024 * 1024) throw new Error('Faqat MP4 yoki WebM, 15 MB gacha');
  const id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const parts = Math.ceil(file.size / CHUNK);
  let url = '';
  for (let i = 0; i < parts; i++) {
    const r = await fetch(`/api/admin/video?id=${id}&i=${i}&size=${file.size}&type=${encodeURIComponent(file.type)}`, { method: 'POST', body: file.slice(i * CHUNK, (i + 1) * CHUNK) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Video yuklanmadi');
    url = d.url;
    onProgress(Math.round(((i + 1) / parts) * 100));
  }
  return url;
}

function Media({ value, onChange, setMsg }) {
  const pick = async (e, kind) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setMsg('Yuklanmoqda…');
    try {
      const url = kind === 'video' ? await uploadVideo(f, (p) => setMsg(`Video yuklanmoqda: ${p}%`)) : await uploadImage(f);
      onChange({ [kind]: url });
      setMsg('Yuklandi. Endi «Saqlash»ni bosing.');
    } catch (err) {
      setMsg(err.message);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs">
      {[['image', 'Rasm', 'image/*'], ['video', 'Video', 'video/mp4,video/webm']].map(([kind, label, accept]) => (
        <span key={kind} className="flex items-center gap-2">
          <label className="btn-ghost cursor-pointer text-xs">
            {value[kind] ? `${label}ni almashtirish` : `${label} yuklash`}
            <input type="file" accept={accept} className="hidden" onChange={(e) => pick(e, kind)} />
          </label>
          {value[kind] && <button type="button" onClick={() => onChange({ [kind]: '' })} className="text-rose-400 underline">olib tashlash</button>}
        </span>
      ))}
    </div>
  );
}

export default function AdminContent() {
  const [earn, setEarn] = useState(null);
  const [ad, setAd] = useState(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const get = (key) => fetch(`/api/content?key=${key}`, { cache: 'no-store' }).then((r) => r.json()).then((d) => d.data);
    get('earn').then((d) => setEarn(d || { title: '', sub: '', cards: [] })).catch(() => {});
    get('ad').then((d) => setAd(d || { enabled: true, title: '', text: '', href: '', image: '', video: '' })).catch(() => {});
  }, []);

  async function save(key, data, set) {
    setMsg('Saqlanmoqda…');
    const r = await fetch('/api/admin/content', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, data }) }).catch(() => null);
    if (!r?.ok) return setMsg("Saqlab bo'lmadi");
    set((await r.json()).data);
    setMsg('Saqlandi ✓');
  }

  if (!earn || !ad) return <p className="text-sm text-muted">Yuklanmoqda…</p>;
  const card = (i, patch) => setEarn((e) => ({ ...e, cards: e.cards.map((c, n) => (n === i ? { ...c, ...patch } : c)) }));
  const field = (value, onChange, placeholder, area) =>
    area ? <textarea rows={3} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={inputCls} /> : <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={inputCls} />;

  return (
    <div className="space-y-8">
      {msg && <p className="rounded-xl border border-line px-4 py-2 text-sm">{msg}</p>}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">"Pul ishlash" sahifasi</h2>
        <p className="text-xs text-muted">Karta qo'shmasangiz standart 3 ta karta turadi. Siz yozgan matn hamma tillarda bir xil ko'rinadi.</p>
        {field(earn.title, (v) => setEarn({ ...earn, title: v }), 'Sahifa sarlavhasi')}
        {field(earn.sub, (v) => setEarn({ ...earn, sub: v }), 'Sarlavha ostidagi matn', true)}
        {earn.cards.map((c, i) => (
          <div key={i} className="card space-y-2 p-4">
            {field(c.title, (v) => card(i, { title: v }), 'Karta nomi')}
            {field(c.text, (v) => card(i, { text: v }), 'Matn', true)}
            {field(c.button, (v) => card(i, { button: v }), 'Tugma yozuvi')}
            {field(c.href, (v) => card(i, { href: v }), 'Tugma havolasi (https://… yoki /sotish)')}
            <Media value={c} onChange={(p) => card(i, p)} setMsg={setMsg} />
            <button type="button" onClick={() => setEarn({ ...earn, cards: earn.cards.filter((_, n) => n !== i) })} className="text-xs text-rose-400 underline">Kartani o'chirish</button>
          </div>
        ))}
        <div className="flex gap-2">
          <button type="button" onClick={() => setEarn({ ...earn, cards: [...earn.cards, { ...EMPTY_CARD }] })} className="btn-ghost text-sm">+ Karta qo'shish</button>
          <button type="button" onClick={() => save('earn', earn, setEarn)} className="btn-primary text-sm">Saqlash</button>
        </div>
      </section>

      <AdminTgBot />

      <section className="card space-y-2 p-4">
        <h2 className="text-lg font-semibold">Burchakdagi e'lon (Telegram kanal)</h2>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={ad.enabled} onChange={(e) => setAd({ ...ad, enabled: e.target.checked })} /> Saytda ko'rsatilsin
        </label>
        {field(ad.title, (v) => setAd({ ...ad, title: v }), 'Sarlavha')}
        {field(ad.text, (v) => setAd({ ...ad, text: v }), 'Matn')}
        {field(ad.href, (v) => setAd({ ...ad, href: v }), 'Kanal havolasi (https://t.me/…)')}
        <Media value={ad} onChange={(p) => setAd((a) => ({ ...a, ...p }))} setMsg={setMsg} />
        <button type="button" onClick={() => save('ad', ad, setAd)} className="btn-primary text-sm">Saqlash</button>
      </section>
    </div>
  );
}
