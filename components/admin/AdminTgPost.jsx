'use client';

// Kanalga skin e'loni: forma, jonli ko'rinish va "Joylash" (tasdiqdan keyin). Post saytga ham tushadi.
import { useEffect, useMemo, useState } from 'react';
import { inputCls } from './ui';
import { Field, Intro, Switch } from './Form';
import { composeSkinPost, QUALITIES } from '@/lib/channelPost';

const EMPTY = { name: '', stattrak: false, quality: 'field tested', float: '', qty: '1', price: '', unban: '', admin: 'oxy_skins' };

// katta rasmni 1280px JPEG'ga siqamiz (so'rov hajmi chegarasi uchun)
async function shrink(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1280 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * k);
  canvas.height = Math.round(img.height * k);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('rasm'))), 'image/jpeg', 0.85));
}

export default function AdminTgPost() {
  const [f, setF] = useState(EMPTY);
  const [photos, setPhotos] = useState([]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [link, setLink] = useState('');
  const post = composeSkinPost(f);
  const urls = useMemo(() => photos.map((p) => URL.createObjectURL(p)), [photos]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  const set = (patch) => {
    setF((s) => ({ ...s, ...patch }));
    setConfirm(false);
    setMsg('');
    setLink('');
  };

  async function addPhotos(e) {
    const files = [...e.target.files].slice(0, 3 - photos.length);
    e.target.value = '';
    try {
      const small = await Promise.all(files.map(shrink));
      setPhotos((p) => [...p, ...small].slice(0, 3));
      setConfirm(false);
    } catch {
      setMsg("Rasmni ochib bo'lmadi");
    }
  }

  async function publish() {
    setBusy(true);
    setMsg('Joylanmoqda…');
    const body = new FormData();
    Object.entries(f).forEach(([k, v]) => body.append(k, k === 'stattrak' ? (v ? '1' : '') : v));
    photos.forEach((p) => body.append('photo', p, 'skin.jpg'));
    const r = await fetch('/api/admin/tg-post', { method: 'POST', body }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setBusy(false);
    setConfirm(false);
    if (!r?.ok) return setMsg(d?.error || "Joylab bo'lmadi. Kanalni tekshirib, keyin qayta urinib ko'ring.");
    setLink(d.link);
    setMsg('Kanalga joylandi ✓');
    setF((s) => ({ ...EMPTY, admin: s.admin }));
    setPhotos([]);
  }

  return (
    <div className="space-y-4">
      <Intro title="Kanalga skin joylash" text="To'ldiring va «Kanalga joylash»ni bosing. Post @oxyskinshop kanaliga chiqadi va saytdagi «Telegram skinlar»ga ham qo'shiladi." href="/telegram-skinlar" />

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card space-y-3 p-4 sm:p-5">
          <Field label="Skin nomi" value={f.name} onChange={(v) => set({ name: v })} max={100} placeholder="M4A1-S | Solitude" />
          <Switch checked={f.stattrak} onChange={(v) => set({ stattrak: v })} label="StatTrak™" />
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-white/85">Sifat</span>
            <select value={f.quality} onChange={(e) => set({ quality: e.target.value })} className={inputCls}>
              {QUALITIES.map((q) => <option key={q} value={q} className="bg-ink">{q}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Float" value={f.float} onChange={(v) => set({ float: v })} placeholder="0.35" inputMode="decimal" />
            <Field label="Mavjud (ta)" value={f.qty} onChange={(v) => set({ qty: v })} inputMode="numeric" />
          </div>
          <Field label="Narx (so'm)" value={f.price} onChange={(v) => set({ price: v })} placeholder="29990" inputMode="numeric" />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Unban sanasi" value={f.unban} onChange={(v) => set({ unban: v })} placeholder="bo'sh = No ban" />
            <Field label="Admin username" value={f.admin} onChange={(v) => set({ admin: v })} />
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-white/85">Rasmlar (3 tagacha)</span>
            <div className="flex flex-wrap gap-2">
              {urls.map((u, i) => (
                <button key={u} type="button" onClick={() => { setPhotos((p) => p.filter((_, n) => n !== i)); setConfirm(false); }} title="Olib tashlash" className="relative">
                  <img src={u} alt="" className="h-20 w-28 rounded-lg object-cover" />
                  <span className="absolute right-1 top-1 rounded bg-black/70 px-1.5 text-xs">✕</span>
                </button>
              ))}
              {photos.length < 3 && (
                <label className="grid h-20 w-28 cursor-pointer place-items-center rounded-lg border border-dashed border-white/20 text-xs hover:border-white/50">
                  + Rasm
                  <input type="file" accept="image/*" multiple className="hidden" onChange={addPhotos} />
                </label>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-semibold text-muted">Kanalda shunday ko'rinadi</div>
          <div className="card overflow-hidden p-0">
            {urls[0] && <img src={urls[0]} alt="" className="w-full object-cover" />}
            {urls.length > 1 && <div className="mt-0.5 grid grid-cols-2 gap-0.5">{urls.slice(1).map((u) => <img key={u} src={u} alt="" className="h-28 w-full object-cover" />)}</div>}
            <div className="whitespace-pre-wrap p-4 text-sm">{post.text || <span className="text-muted">{post.error}</span>}</div>
          </div>

          {!confirm ? (
            <button type="button" disabled={Boolean(post.error) || busy} onClick={() => setConfirm(true)} className="btn-primary w-full text-sm disabled:opacity-40">Kanalga joylash</button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={busy} onClick={publish} className="btn-primary text-sm disabled:opacity-40">Ha, joylansin</button>
              <button type="button" disabled={busy} onClick={() => setConfirm(false)} className="rounded-xl border border-line text-sm font-semibold">Bekor qilish</button>
            </div>
          )}
          {msg && <p className="text-xs font-semibold">{msg} {link && <a href={link} target="_blank" rel="noopener noreferrer" className="underline">Postni ochish</a>}</p>}
        </div>
      </div>
    </div>
  );
}
