'use client';

// Kanalga skin e'loni: forma, jonli ko'rinish va "Joylash" (tasdiqdan keyin). Post saytga ham tushadi.
import { useEffect, useMemo, useState } from 'react';
import { inputCls } from './ui';
import { Field, Intro, Switch } from './Form';
import { composeSkinPost, QUALITIES } from '@/lib/channelPost';
import Skin3DModal from '../Skin3DModal';

const EMPTY = { name: '', stattrak: false, quality: 'field tested', float: '', qty: '1', price: '', unban: '', admin: 'oxy_skins' };

// katta rasmni 1280px JPEG'ga siqamiz (so'rov hajmi chegarasi uchun)
async function shrink(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1280 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * k);
  canvas.height = Math.round(img.height * k);
  const c = canvas.getContext('2d');
  c.fillStyle = '#0e1116'; // shaffof joylar uchun fon
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('rasm'))), 'image/jpeg', 0.85));
}

// skin rasmidan post uchun karta (to'q fon + nom). Steam rasmi o'z proksimiz orqali — canvas'ga chizish uchun.
async function makeCard({ image, title, color }) {
  const hash = String(image).match(/economy\/image\/([A-Za-z0-9_-]+)/)?.[1];
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = hash ? `/api/simg/${hash}?s=512` : image;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 800;
  const c = canvas.getContext('2d');
  c.fillStyle = '#0e1116';
  c.fillRect(0, 0, 1280, 800);
  const glow = c.createRadialGradient(640, 460, 40, 640, 460, 620);
  glow.addColorStop(0, `${color || '#4b69ff'}55`);
  glow.addColorStop(1, '#0e111600');
  c.fillStyle = glow;
  c.fillRect(0, 0, 1280, 800);
  const k = Math.min(1000 / img.width, 560 / img.height);
  c.drawImage(img, 640 - (img.width * k) / 2, 460 - (img.height * k) / 2, img.width * k, img.height * k);
  c.textAlign = 'center';
  c.fillStyle = '#ffffff';
  c.font = '700 52px system-ui, sans-serif';
  c.fillText(title, 640, 100, 1200);
  c.fillStyle = color || '#4b69ff';
  c.fillRect(440, 130, 400, 6);
  c.fillStyle = '#ffffff80';
  c.font = '600 28px system-ui, sans-serif';
  c.fillText('oxyshop.uz', 640, 770);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('rasm'))), 'image/jpeg', 0.9));
}

// initial/card/floatName — LIS katalogidan ochilganda oldindan to'ldirish uchun
export default function AdminTgPost({ initial, card, floatName }) {
  const [f, setF] = useState(() => ({ ...EMPTY, ...initial }));
  const [photos, setPhotos] = useState([]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [link, setLink] = useState('');
  const [inspect, setInspect] = useState(null); // 3D uchun inspect havola
  const [show3d, setShow3d] = useState(false);
  useEffect(() => {
    let live = true;
    if (card?.image) makeCard(card).then((b) => live && setPhotos((p) => [b, ...p].slice(0, 3))).catch(() => live && setMsg("Skin rasmini olib bo'lmadi, o'zingiz qo'shing"));
    if (floatName) {
      fetch(`/api/admin/tg-post?name=${encodeURIComponent(floatName)}`)
        .then((r) => r.json())
        .then((d) => {
          if (!live) return;
          if (d.inspect) setInspect(d.inspect);
          if (d.float != null) setF((s) => ({ ...s, float: s.float || d.float.toFixed(2) }));
        })
        .catch(() => {});
    }
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const post = composeSkinPost(f);
  const urls = useMemo(() => photos.map((p) => URL.createObjectURL(p)), [photos]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  const set = (patch) => {
    setF((s) => ({ ...s, ...patch }));
    setConfirm(false);
    setMsg('');
    setLink('');
  };

  async function addFiles(list) {
    const files = list.slice(0, 3);
    if (!files.length) return;
    try {
      const small = await Promise.all(files.map(shrink));
      setPhotos((p) => [...p, ...small].slice(0, 3));
      setConfirm(false);
    } catch {
      setMsg("Rasmni ochib bo'lmadi");
    }
  }

  function addPhotos(e) {
    addFiles([...e.target.files]);
    e.target.value = '';
  }

  const [dragging, setDragging] = useState(false);

  // rasm fayllarini sahifaga sudrab tashlash (brauzer faylni ochib yubormasligi ham shu yerda)
  useEffect(() => {
    const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
    const onOver = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDragging(true);
    };
    const onLeave = (e) => { if (!e.relatedTarget) setDragging(false); };
    const onDrop = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDragging(false);
      addFiles([...e.dataTransfer.files].filter((x) => x.type.startsWith('image/')));
    };
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // skrinshotni Ctrl+V bilan qo'yish
  useEffect(() => {
    const onPaste = (e) => {
      const files = [...(e.clipboardData?.files || [])].filter((x) => x.type.startsWith('image/'));
      if (!files.length) return;
      e.preventDefault();
      addFiles(files);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function publish() {
    setBusy(true);
    setMsg('Joylanmoqda…');
    const body = new FormData();
    Object.entries(f).forEach(([k, v]) => body.append(k, typeof v === 'boolean' ? (v ? '1' : '') : v));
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
              {f.plain && <option value="" className="bg-ink">—</option>}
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
            <p className="mb-2 text-[11px] leading-snug text-muted">Rasmni shu oynaga sudrab tashlang yoki skrinshot olib (Win+Shift+S) Ctrl+V bosing.</p>
            {inspect && (
              <button type="button" onClick={() => setShow3d(true)} className="mb-2 rounded-xl border border-line px-4 py-2 text-xs font-semibold hover:border-white/40">
                3D ko'rish
              </button>
            )}
            {show3d && <Skin3DModal inspectLink={inspect} title={f.name} onClose={() => setShow3d(false)} />}
            <div className={`flex flex-wrap gap-2 rounded-xl border border-dashed p-2 transition ${dragging ? 'border-sky-400 bg-sky-400/10' : 'border-transparent'}`}>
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
