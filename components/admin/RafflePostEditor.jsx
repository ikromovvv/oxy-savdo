'use client';

// Rozigrish posti dizayneri: tahrirlanadigan kartalar (chapda) va Telegram'dagi ko'rinish (o'ngda).
import { useEffect, useState } from 'react';
import { composePost, prizeText, resultText, visibleLength } from '@/lib/rafflePost';
import { Field } from './Form';
import { Icon, Svg, inputCls } from './ui';

const DRAFT = 'oxy:raffle-draft';
const EMPTY = {
  title: 'ROZIGRISH!',
  intro: '',
  rows: [["Sovg'a", ''], ['Holati', ''], ["G'oliblar", '1 ta']],
  start: '',
  end: '',
  footer: 'OXY SAVDO — CS2 skinlar',
};
const SAMPLE = { tgId: 1, tgUsername: 'username', tgName: 'Ism' };
const TABS = [
  ['post', 'Post'],
  ['bot', 'Bot javobi'],
  ['result', "G'olib e'loni"],
  ['prize', 'Yutuq xabari'],
];

// Har bir xabar haqiqatda kimga boradi
const HINTS = {
  post: 'Kanalga chiqadi.',
  bot: "Botda /start bosgan odamga boradi.",
  result: "«G'olibni tanlash» bosilganda kanalga va g'olibning shaxsiy chatiga boradi.",
  prize: "Ishtirokchilar ro'yxatidagi «Yutuq» tugmasi bosilganda faqat o'sha odamga boradi.",
};

function Card({ title, children }) {
  return (
    <div className="rounded-2xl border border-line bg-white/[0.02] p-3.5">
      <div className="mb-2.5 text-xs font-bold uppercase tracking-wide text-muted">{title}</div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

// Matn composePost/… ichida HTML'dan tozalangan (esc), shuning uchun innerHTML xavfsiz
const bubble =
  'whitespace-pre-wrap break-words text-[13px] leading-relaxed [&_a]:text-sky-300 [&_pre]:my-1 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border-l-2 [&_pre]:border-sky-400 [&_pre]:bg-black/30 [&_pre]:p-2 [&_pre]:font-mono [&_pre]:text-[11px] [&_pre]:leading-snug';

function Message({ html, image, buttons = [] }) {
  return (
    <div>
      <div className="overflow-hidden rounded-2xl rounded-bl-md bg-[#182533]">
        {image && <img src={image} alt="" className="max-h-64 w-full object-cover" />}
        <div className="px-3 py-2">
          <div className="mb-0.5 text-xs font-bold text-sky-300">oxygen rozigrish</div>
          <div className={bubble} dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      </div>
      {buttons.map((b) => (
        <div key={b} className="mt-1 rounded-lg bg-[#182533]/80 py-2 text-center text-xs font-semibold">{b}</div>
      ))}
    </div>
  );
}

export default function RafflePostEditor({ data, busy, onSend }) {
  const [post, setPost] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [image, setImage] = useState('');
  const [tab, setTab] = useState('post');

  // qoralama brauzerda saqlanadi (rasmdan tashqari)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT));
      if (saved?.rows) setPost({ ...EMPTY, ...saved });
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(DRAFT, JSON.stringify(post));
  }, [post, loaded]);
  useEffect(() => {
    if (!photo) return setImage('');
    const url = URL.createObjectURL(photo);
    setImage(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const set = (key) => (value) => setPost((p) => ({ ...p, [key]: value }));
  const setRow = (i, j, value) => set('rows')(post.rows.map((r, n) => (n === i ? r.map((c, m) => (m === j ? value : c)) : r)));

  const html = composePost(post);
  const length = visibleLength(html);
  const limit = photo ? 1024 : 4096;
  const badDates = Boolean(post.start && post.end && post.end <= post.start);
  const ready = post.title.trim() && !badDates && length <= limit;

  async function publish() {
    if (await onSend(post, photo, false)) {
      setPost(EMPTY);
      setPhoto(null);
    }
  }

  const bot = data.samples || {};
  const preview = {
    post: <Message html={html} image={image} buttons={[`🎁 Qatnashish · ${data.eligible}`, '🤖 Shartlarni tekshirish']} />,
    bot: (
      <div className="space-y-3">
        <Message html={(bot.before || '').replace(/</g, '&lt;')} buttons={['📢 Kanalga o‘tish', '🌐 oxyshop.uz', '🔄 Qayta tekshirish']} />
        <Message html={(bot.after || '').replace(/</g, '&lt;')} buttons={['🌐 oxyshop.uz', '🔄 Qayta tekshirish']} />
      </div>
    ),
    result: <Message html={resultText([SAMPLE], data.eligible || 1)} buttons={["🛒 Skinlarni ko'rish"]} />,
    prize: <Message html={prizeText(post.rows[0]?.[1] || '★ Skin nomi', SAMPLE)} />,
  }[tab];

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-3">
        <Card title="Sarlavha va matn">
          <Field label="Sarlavha" value={post.title} onChange={set('title')} max={100} />
          <Field label="Matn (ixtiyoriy)" area value={post.intro} onChange={set('intro')} max={600} />
        </Card>

        <Card title="Jadval">
          {post.rows.map((row, i) => (
            <div key={i} className="flex gap-2">
              <input value={row[0]} onChange={(e) => setRow(i, 0, e.target.value)} maxLength={24} placeholder="Nomi" aria-label={`${i + 1}-qator nomi`} className={`${inputCls} !w-32 flex-none`} />
              <input value={row[1]} onChange={(e) => setRow(i, 1, e.target.value)} maxLength={80} placeholder="Qiymati" aria-label={`${i + 1}-qator qiymati`} className={`${inputCls} min-w-0 flex-1`} />
              <button type="button" onClick={() => set('rows')(post.rows.filter((_, n) => n !== i))} aria-label="Qatorni o'chirish" className="flex-none rounded-xl border border-line px-2.5 text-muted hover:border-rose-400/50 hover:text-rose-300">
                <Svg d={Icon.trash} className="h-4 w-4" />
              </button>
            </div>
          ))}
          <button type="button" disabled={post.rows.length >= 10} onClick={() => set('rows')([...post.rows, ['', '']])} className="flex items-center gap-1.5 rounded-xl border border-dashed border-white/20 px-3 py-2 text-xs font-medium hover:border-white/50 disabled:opacity-40">
            <Svg d={Icon.plus} className="h-3.5 w-3.5" /> Qator qo'shish
          </button>
          <p className="text-[11px] text-muted">Qiymati bo'sh qator postga chiqmaydi.</p>
        </Card>

        <Card title="Vaqti">
          <div className="grid gap-3 sm:grid-cols-2">
            {[['Boshlanishi', 'start'], ['Tugashi', 'end']].map(([label, key]) => (
              <label key={key} className="block">
                <span className="mb-1 block text-xs font-semibold">{label}</span>
                <input type="datetime-local" value={post[key]} onChange={(e) => set(key)(e.target.value)} className={`${inputCls} [color-scheme:dark]`} />
              </label>
            ))}
          </div>
          <p className={`text-[11px] ${badDates ? 'text-rose-400' : 'text-muted'}`}>{badDates ? "Tugash vaqti boshlanishidan keyin bo'lishi kerak." : "Sanalar jadvalda ko'rinadi. G'olibni o'zingiz tanlaysiz."}</p>
        </Card>

        <Card title="Rasm va pastki yozuv">
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-white/20 p-3 text-sm transition hover:border-white/50">
            <Svg d={Icon.image} className="h-5 w-5 text-muted" />
            <span className="min-w-0 flex-1 truncate">{photo ? photo.name : "Sovg'a rasmini yuklash (JPG/PNG, 4 MB gacha)"}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { setPhoto(e.target.files?.[0] || null); e.target.value = ''; }} />
          </label>
          {photo && <button type="button" onClick={() => setPhoto(null)} className="text-[11px] text-rose-400 hover:underline">Rasmni olib tashlash</button>}
          <Field label="Pastki yozuv" value={post.footer} onChange={set('footer')} max={200} />
        </Card>
      </div>

      <div className="min-w-0 xl:sticky xl:top-4 xl:self-start">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {TABS.map(([key, label]) => (
            <button key={key} type="button" onClick={() => setTab(key)} className={`rounded-full px-3 py-1 text-xs font-medium ${tab === key ? 'bg-white text-ink' : 'border border-line text-white/70'}`}>{label}</button>
          ))}
        </div>
        <div className="rounded-2xl bg-[#0e1621] p-3">{preview}</div>
        {tab === 'post' && <div className={`mt-1.5 text-right text-[11px] tabular-nums ${length > limit ? 'text-rose-400' : 'text-muted'}`}>{length}/{limit} belgi</div>}
        <div className="mt-3 grid gap-2">
          {tab === 'post' && <button type="button" disabled={busy || !ready} onClick={publish} className="btn-primary text-sm disabled:opacity-40">📢 Kanalga joylash</button>}
          <button type="button" disabled={busy || (tab === 'post' && !ready)} onClick={() => onSend(post, photo, true, tab)} className="btn-ghost text-sm disabled:opacity-40">👀 «{TABS.find(([k]) => k === tab)[1]}» namunasini o'zimga yuborish</button>
          <p className="text-[11px] leading-snug text-muted">{HINTS[tab]}</p>
        </div>
      </div>
    </div>
  );
}
