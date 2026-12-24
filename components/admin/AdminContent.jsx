'use client';

// Kontent: "Pul ishlash" sahifasi, burchakdagi e'lon va Telegram bot adminlari
import { useEffect, useState } from 'react';
import { Icon, Svg } from './ui';
import AdminTgBot from './AdminTgBot';
import AdminMusic from './AdminMusic';
import { Field, Intro, SaveBar, Switch } from './Form';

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
  if (!['video/mp4', 'video/webm', 'audio/mpeg', 'audio/mp4'].includes(file.type) || file.size > 15 * 1024 * 1024) throw new Error('Faqat MP3, MP4 yoki WebM, 15 MB gacha');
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
    <div className="grid grid-cols-2 gap-3">
      {[['image', 'Rasm', 'image/*', 'JPG yoki PNG'], ['video', 'Video', 'video/mp4,video/webm', 'MP4, 15 MB gacha']].map(([kind, label, accept, note]) => (
        <div key={kind}>
          <label className="relative grid aspect-video cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-white/15 bg-white/[0.02] text-center transition hover:border-white/40 hover:bg-white/[0.05]">
            {value[kind] ? (
              kind === 'image' ? <img src={value[kind]} alt="" className="h-full w-full object-cover" /> : <video src={value[kind]} muted className="h-full w-full object-cover" />
            ) : (
              <span className="px-2">
                <Svg d={kind === 'image' ? Icon.image : Icon.play} className="mx-auto h-5 w-5 text-muted" />
                <span className="mt-1.5 block text-xs font-semibold">{label} yuklash</span>
                <span className="block text-[10px] text-muted">{note}</span>
              </span>
            )}
            <input type="file" accept={accept} className="hidden" onChange={(e) => pick(e, kind)} />
          </label>
          {value[kind] && <button type="button" onClick={() => onChange({ [kind]: '' })} className="mt-1.5 text-[11px] text-rose-400 hover:underline">{label}ni olib tashlash</button>}
        </div>
      ))}
    </div>
  );
}

const TABS = [
  ['earn', 'Pul ishlash', 'Sahifadagi matn va kartalar', Icon.wallet],
  ['ad', "Burchakdagi e'lon", 'Kanalga chaqiruvchi oyna', Icon.image],
  ['bot', 'Telegram bot', 'Adminlar ro\'yxati', Icon.users],
  ['music', 'Musiqa', 'Kitlarga audio yuklash', Icon.play],
];

export default function AdminContent() {
  const [tab, setTab] = useState('earn');
  const [earn, setEarn] = useState(null);
  const [ad, setAd] = useState(null);
  const [saved, setSaved] = useState({}); // oxirgi saqlangan holat — o'zgarishni aniqlash uchun
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const get = (key, fallback, set) =>
      fetch(`/api/content?key=${key}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          const data = d.data || fallback;
          set(data);
          setSaved((s) => ({ ...s, [key]: JSON.stringify(data) }));
        })
        .catch(() => setMsg("Yuklab bo'lmadi"));
    get('earn', { title: '', sub: '', cards: [] }, setEarn);
    get('ad', { enabled: true, title: '', text: '', href: '', image: '', video: '' }, setAd);
  }, []);
  useEffect(() => setMsg(''), [tab]);

  async function save(key, data, set) {
    setMsg('Saqlanmoqda…');
    const r = await fetch('/api/admin/content', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, data }) }).catch(() => null);
    if (!r?.ok) return setMsg("Saqlab bo'lmadi");
    const next = (await r.json()).data;
    set(next);
    setSaved((s) => ({ ...s, [key]: JSON.stringify(next) }));
    setMsg('Saqlandi ✓');
  }

  const card = (i, patch) => {
    setMsg('');
    setEarn((e) => ({ ...e, cards: e.cards.map((c, n) => (n === i ? { ...c, ...patch } : c)) }));
  };
  const editEarn = (patch) => {
    setMsg('');
    setEarn((e) => ({ ...e, ...patch }));
  };
  const editAd = (patch) => {
    setMsg('');
    setAd((a) => ({ ...a, ...patch }));
  };
  const move = (i, step) =>
    setEarn((e) => {
      const cards = [...e.cards];
      [cards[i], cards[i + step]] = [cards[i + step], cards[i]];
      return { ...e, cards };
    });

  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {TABS.map(([key, title, sub, icon]) => (
          <button key={key} type="button" onClick={() => setTab(key)} aria-pressed={tab === key} className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${tab === key ? 'border-white bg-white text-ink' : 'border-line bg-white/[0.02] hover:border-white/30'}`}>
            <span className={`grid h-10 w-10 flex-none place-items-center rounded-xl ${tab === key ? 'bg-ink text-white' : 'bg-white/10'}`}>
              <Svg d={icon} className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold">{title}</span>
              <span className={`block truncate text-[11px] ${tab === key ? 'text-ink/60' : 'text-muted'}`}>{sub}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === 'earn' && (!earn ? <p className="text-sm text-muted">{msg || 'Yuklanmoqda…'}</p> : (
          <div className="space-y-4">
            <Intro title={'"Pul ishlash" sahifasi'} text="Sahifaning sarlavhasi va ostidagi kartalar. Karta qo'shmasangiz, standart 3 ta karta turadi. Siz yozgan matn hamma tillarda bir xil ko'rinadi." href="/pul-ishlash" />

            <div className="card space-y-4 p-4 sm:p-5">
              <h3 className="text-sm font-bold">Sahifa boshi</h3>
              <Field label="Sarlavha" value={earn.title} onChange={(v) => editEarn({ title: v })} max={80} placeholder="Masalan: Video ishlab pul ishlash" />
              <Field label="Sarlavha ostidagi matn" area value={earn.sub} onChange={(v) => editEarn({ sub: v })} max={300} placeholder="Qisqacha tushuntirish" />
            </div>

            {earn.cards.map((c, i) => (
              <div key={i} className="card p-4 sm:p-5">
                <div className="mb-4 flex items-center gap-3">
                  <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-white text-sm font-bold text-ink">{i + 1}</span>
                  <h3 className="min-w-0 flex-1 truncate text-sm font-bold">{c.title || 'Yangi karta'}</h3>
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Yuqoriga" className="grid h-8 w-8 place-items-center rounded-lg border border-line disabled:opacity-30"><Svg d={Icon.chevron} className="h-4 w-4 rotate-180" /></button>
                  <button type="button" disabled={i === earn.cards.length - 1} onClick={() => move(i, 1)} aria-label="Pastga" className="grid h-8 w-8 place-items-center rounded-lg border border-line disabled:opacity-30"><Svg d={Icon.chevron} className="h-4 w-4" /></button>
                  <button type="button" onClick={() => editEarn({ cards: earn.cards.filter((_, n) => n !== i) })} aria-label="Kartani o'chirish" className="grid h-8 w-8 place-items-center rounded-lg border border-rose-400/30 text-rose-300 hover:bg-rose-400/10"><Svg d={Icon.trash} className="h-4 w-4" /></button>
                </div>
                <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_300px]">
                  <div className="space-y-3">
                    <Field label="Karta nomi" value={c.title} onChange={(v) => card(i, { title: v })} max={80} />
                    <Field label="Matn" area value={c.text} onChange={(v) => card(i, { text: v })} max={600} />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Tugma yozuvi" value={c.button} onChange={(v) => card(i, { button: v })} max={40} placeholder="Boshlash" />
                      <Field label="Tugma qayerga olib boradi" value={c.href} onChange={(v) => card(i, { href: v })} placeholder="https://… yoki /sotish" />
                    </div>
                  </div>
                  <Media value={c} onChange={(p) => card(i, p)} setMsg={setMsg} />
                </div>
              </div>
            ))}

            <button type="button" onClick={() => editEarn({ cards: [...earn.cards, { ...EMPTY_CARD }] })} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 py-4 text-sm font-semibold text-white/80 transition hover:border-white/50 hover:text-white">
              <Svg d={Icon.plus} className="h-4 w-4" /> Karta qo'shish
            </button>
            <SaveBar dirty={JSON.stringify(earn) !== saved.earn} msg={msg} onSave={() => save('earn', earn, setEarn)} />
          </div>
        ))}

        {tab === 'ad' && (!ad ? <p className="text-sm text-muted">{msg || 'Yuklanmoqda…'}</p> : (
          <div className="space-y-4">
            <Intro title="Burchakdagi e'lon" text="Saytning burchagida chiqadigan kichik oyna. Odatda Telegram kanalga chaqirish uchun." href="/" />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
              <div className="card space-y-4 p-4 sm:p-5">
                <Switch checked={ad.enabled} onChange={(v) => editAd({ enabled: v })} label={ad.enabled ? "Saytda ko'rsatilmoqda" : "Saytda yashirilgan"} />
                <Field label="Sarlavha" value={ad.title} onChange={(v) => editAd({ title: v })} max={80} />
                <Field label="Matn" value={ad.text} onChange={(v) => editAd({ text: v })} max={160} />
                <Field label="Kanal havolasi" value={ad.href} onChange={(v) => editAd({ href: v })} placeholder="https://t.me/…" hint="Oynani bosgan odam shu manzilga o'tadi" />
                <Media value={ad} onChange={editAd} setMsg={setMsg} />
              </div>
              <div>
                <div className="mb-2 text-xs font-semibold text-muted">Taxminiy ko'rinishi</div>
                <div className={`card overflow-hidden p-0 transition ${ad.enabled ? '' : 'opacity-40'}`}>
                  {ad.video ? <video src={ad.video} muted className="aspect-video w-full object-cover" /> : ad.image ? <img src={ad.image} alt="" className="aspect-video w-full object-cover" /> : <div className="grid aspect-video place-items-center bg-white/5"><Svg d={Icon.image} className="h-6 w-6 text-muted" /></div>}
                  <div className="p-3">
                    <div className="text-sm font-bold">{ad.title || 'Sarlavha'}</div>
                    <div className="mt-0.5 text-xs text-muted">{ad.text || 'Matn shu yerda chiqadi'}</div>
                  </div>
                </div>
                <p className="mt-2 text-[11px] leading-snug text-muted">Bo'sh qoldirilgan joylarga saytda standart matn chiqishi mumkin.</p>
              </div>
            </div>
            <SaveBar dirty={JSON.stringify(ad) !== saved.ad} msg={msg} onSave={() => save('ad', ad, setAd)} />
          </div>
        ))}

        {tab === 'music' && <AdminMusic upload={uploadVideo} />}

        {/* yozilganlar yo'qolmasligi uchun bo'lim yashiriladi, o'chirilmaydi */}
        <div className={tab === 'bot' ? '' : 'hidden'}>
          <AdminTgBot />
        </div>
      </div>
    </div>
  );
}
