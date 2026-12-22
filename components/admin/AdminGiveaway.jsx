'use client';

// Rozigrish: post joylash, ishtirokchilar, g'olib tanlash — hammasi shu sahifadan
import { useCallback, useEffect, useState } from 'react';
import { ask, notice } from '@/lib/dialog';
import { Field } from './Form';
import { Icon, Svg, inputCls } from './ui';

const who = (e) => (e.tgUsername ? `@${e.tgUsername}` : e.tgName || `ID ${e.tgId}`);
const when = (ts) => (ts ? new Date(ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
const ERRORS = {
  no_eligible: "Ikkala shartni bajargan (va hali yutmagan) ishtirokchi yo'q.",
  bad_photo: 'Rasm JPG, PNG yoki WebP bo\'lsin, 4 MB gacha.',
  bad_text: "Matn bo'sh yoki juda uzun.",
  giveaway_not_configured: "Bot sozlanmagan (Vercel'da GIVEAWAY_BOT_TOKEN).",
  unauthorized: 'Qaytadan admin panelga kiring.',
  test_not_found: "Bu username ro'yxatda yo'q. U avval botda /start bosishi kerak.",
};

function Step({ n, title, hint, children }) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-white text-sm font-bold text-ink">{n}</span>
        <div>
          <h2 className="text-base font-bold tracking-tight">{title}</h2>
          <p className="text-xs text-muted">{hint}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

export default function AdminGiveaway() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [prize, setPrize] = useState('');
  const [info, setInfo] = useState('');
  const [until, setUntil] = useState('');
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [count, setCount] = useState(1);
  const [testName, setTestName] = useState('');
  const [testResult, setTestResult] = useState(null);
  const [q, setQ] = useState('');
  const [target, setTarget] = useState(null); // yutuq yuboriladigan ishtirokchi
  const [skin, setSkin] = useState('');

  const load = useCallback(() => {
    fetch('/api/giveaway/admin', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        setData(d);
        setErr('');
      })
      .catch(() => setErr("Ma'lumotni yuklab bo'lmadi"));
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, [load]);
  useEffect(() => {
    if (!photo) return setPreview('');
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const text = [prize.trim() && `🎁 ROZIGRISH! Sovg'a: ${prize.trim()}`, info.trim(), until.trim() && `⏰ Yakuni: ${until.trim()}`].filter(Boolean).join('\n\n');
  const limit = data ? (photo ? data.limits.photo : data.limits.text) : 900;

  async function call(init) {
    setBusy(true);
    try {
      const r = await fetch('/api/giveaway/admin', { method: 'POST', ...init });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        notice(ERRORS[d.error] || `Xato: ${d.error || r.status}`);
        return null;
      }
      load();
      return d;
    } catch {
      notice("Internet bilan aloqa yo'q");
      return null;
    } finally {
      setBusy(false);
    }
  }
  const json = (body) => call({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  async function publish() {
    if (!(await ask(`Post ${data.channel.label} kanaliga HOZIR chiqadi. Joylansinmi?`, { ok: 'Joylash' }))) return;
    const form = new FormData();
    form.append('text', text);
    if (photo) form.append('photo', photo);
    if (await call({ body: form })) {
      notice("Post kanalga joylandi ✓");
      setPrize('');
      setInfo('');
      setUntil('');
      setPhoto(null);
    }
  }

  async function draw() {
    // maydon to'ldirilgan bo'lsa — faqat sinov: kanalga chiqmaydi, tarixga yozilmaydi
    if (testName.trim()) {
      const d = await json({ action: 'test', username: testName });
      if (d) setTestResult({ name: who(d.winner), sent: d.sent });
      return;
    }
    if (!(await ask(`${count} ta g'olib tanlanib, kanalga e'lon qilinsinmi?`, { ok: 'Tanlash' }))) return;
    const d = await json({ action: 'draw', count });
    if (d) notice(`${d.announced ? "G'olib kanalga e'lon qilindi" : "G'olib tanlandi, lekin kanalga e'lon yuborilmadi"}: ${d.winners.map(who).join(', ')}`);
  }

  async function sendPrizeTo() {
    if (!(await ask(`${who(target)} ga «${skin.trim()}» yutug'i haqida shaxsiy xabar yuborilsinmi?`, { ok: 'Yuborish' }))) return;
    if (await json({ action: 'prize', tgId: target.tgId, skin: skin.trim() })) {
      notice('Xabar yuborildi ✓');
      setTarget(null);
      setSkin('');
    }
  }

  async function reset() {
    if (!(await ask("Yangi rozigrish boshlansinmi?\nHamma ishtirokchi nolga tushadi, g'oliblar tarixi o'chadi. Qaytarib bo'lmaydi. Steam bog'lanishlari saqlanadi.", { ok: 'Tozalash', danger: true }))) return;
    const d = await json({ action: 'reset' });
    if (d) notice(`${d.cleared} ta ishtirokchi nolga tushirildi`);
  }

  if (err && !data) return <p className="text-sm text-rose-400">{err}</p>;
  if (!data) return <div className="h-40 animate-pulse rounded-2xl bg-white/5" />;

  const t = q.trim().toLowerCase();
  const list = data.entries.filter((e) => !t || `${e.tgUsername} ${e.tgName} ${e.steamName}`.toLowerCase().includes(t));

  return (
    <div className="space-y-4">
      {!data.configured && <p className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-200">Bot sozlanmagan: Vercel'da GIVEAWAY_BOT_TOKEN va GIVEAWAY_WEBHOOK_SECRET kerak.</p>}

      <div className="grid grid-cols-3 gap-3">
        {[['Kanal', data.channel.label, data.channel.link], ['Botni boshlagan', data.started], ['Ishtirokchi', data.eligible]].map(([label, value, href]) => (
          <div key={label} className="card min-w-0 p-4">
            <div className="text-xs text-muted">{label}</div>
            {href ? (
              <a href={href} target="_blank" rel="noreferrer" className="mt-1 block truncate text-sm font-bold hover:underline sm:text-lg">{value}</a>
            ) : (
              <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
            )}
          </div>
        ))}
      </div>

      <Step n="1" title="Kanalga post joylash" hint="Shartlar va «Qatnashish» tugmasi o'zi qo'shiladi">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="space-y-3">
            <Field label="Sovg'a" value={prize} onChange={setPrize} max={100} placeholder="★ Falchion Knife | Scorched" />
            <Field label="Qo'shimcha matn (ixtiyoriy)" area value={info} onChange={setInfo} max={500} />
            <Field label="Qachon yakunlanadi (ixtiyoriy)" value={until} onChange={setUntil} max={60} placeholder="30-dekabr, 20:00" hint="Faqat matnda ko'rinadi. G'olibni o'zingiz tanlaysiz." />
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-white/20 p-3 text-sm transition hover:border-white/50">
              <Svg d={Icon.image} className="h-5 w-5 text-muted" />
              <span className="min-w-0 flex-1 truncate">{photo ? photo.name : "Sovg'a rasmini yuklash (JPG/PNG, 4 MB gacha)"}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { setPhoto(e.target.files?.[0] || null); e.target.value = ''; }} />
            </label>
            {photo && <button type="button" onClick={() => setPhoto(null)} className="text-[11px] text-rose-400 hover:underline">Rasmni olib tashlash</button>}
          </div>
          <div>
            <div className="mb-2 text-xs font-semibold text-muted">Kanalda ko'rinishi</div>
            <div className="overflow-hidden rounded-2xl bg-white/[0.06]">
              {preview && <img src={preview} alt="" className="max-h-52 w-full object-cover" />}
              <div className="whitespace-pre-line break-words p-3 text-xs leading-relaxed">{text || <span className="text-muted">Sovg'ani yozing…</span>}{text && <span className="text-muted">{'\n\n'}Shartlar: kanalga obuna + saytda Steam orqali kirish</span>}</div>
              <div className="m-2 rounded-lg bg-white/10 py-2 text-center text-xs font-semibold">🎁 Qatnashish · {data.eligible}</div>
            </div>
          </div>
        </div>
        <button type="button" disabled={busy || !prize.trim() || text.length > limit} onClick={publish} className="btn-primary mt-4 text-sm disabled:opacity-40">Kanalga joylash</button>
        {text.length > limit && <span className="ml-3 text-xs text-rose-400">Matn juda uzun: {text.length}/{limit}</span>}
      </Step>

      <Step n="2" title="G'olibni aniqlash" hint="Obunasi qayta tekshiriladi, natija kanalga e'lon qilinadi">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm">Nechta g'olib</span>
          <input type="number" min="1" max="20" value={count} onChange={(e) => setCount(Math.min(20, Math.max(1, Number(e.target.value) || 1)))} aria-label="G'oliblar soni" className={`${inputCls} !w-20 text-center`} />
          <button type="button" disabled={busy || (!testName.trim() && !data.eligible)} onClick={draw} className="btn-primary text-sm disabled:opacity-40">{testName.trim() ? '🧪 Sinov (haqiqiy emas)' : "🎲 G'olibni tanlash"}</button>
        </div>
        <details className="mt-4 rounded-xl border border-dashed border-amber-400/40 p-3">
          <summary className="cursor-pointer text-xs font-semibold text-amber-300">🧪 TEST MODE</summary>
          <label className="mt-3 block">
            <span className="mb-1 block text-xs text-muted">Test Winner Username</span>
            <input value={testName} onChange={(e) => { setTestName(e.target.value); setTestResult(null); }} placeholder="@username" className={inputCls} />
          </label>
          <p className="mt-2 text-[11px] text-muted">To'ldirilsa, shu akkaunt qo'lda tanlanadi. Natija kanalga chiqmaydi va g'oliblar tarixiga yozilmaydi. Oddiy tanlov uchun maydonni bo'sh qoldiring.</p>
          {testResult && (
            <p className="mt-2 rounded-lg bg-amber-400/10 p-2 text-xs text-amber-200">
              SINOV: {testResult.name} qo'lda tanlandi (haqiqiy natija emas). {testResult.sent ? "Unga «SINOV» xabari yuborildi." : 'Unga xabar yuborilmadi.'}
            </p>
          )}
        </details>
        {data.winners.length > 0 && (
          <div className="mt-4 divide-y divide-line rounded-xl border border-line">
            {data.winners.map((w) => (
              <div key={`${w.tgId}-${w.drawnAt}`} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
                <span className="font-semibold">🏆 {who(w)}</span>
                <span className="flex items-center gap-3 text-xs text-muted">
                  {w.steamid && <a href={`https://steamcommunity.com/profiles/${w.steamid}`} target="_blank" rel="noreferrer" className="hover:text-white hover:underline">{w.steamName || 'Steam'} ↗</a>}
                  <span>{when(w.drawnAt)}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </Step>

      <Step n="3" title="Ishtirokchilar" hint="«Yutuq» — tanlangan odamga shaxsiy xabar (kanalga chiqmaydi)">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Qidirish: username, ism, Steam" className={inputCls} />
        {target && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/25 bg-white/[0.04] p-3">
            <span className="text-sm font-semibold">{who(target)}</span>
            <input autoFocus value={skin} onChange={(e) => setSkin(e.target.value)} maxLength={200} placeholder="Yutgan skin nomi" className={`${inputCls} min-w-0 flex-1`} />
            <button type="button" disabled={busy || !skin.trim()} onClick={sendPrizeTo} className="btn-primary text-sm disabled:opacity-40">Yuborish</button>
            <button type="button" onClick={() => setTarget(null)} className="btn-ghost text-sm">Bekor</button>
          </div>
        )}
        <div className="admin-scroll mt-3 max-h-96 divide-y divide-line overflow-y-auto rounded-xl border border-line">
          {list.length === 0 && <p className="p-6 text-center text-sm text-muted">Hali ishtirokchi yo'q.</p>}
          {list.map((e) => (
            <div key={e.tgId} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <span className={`h-2 w-2 flex-none rounded-full ${e.eligible ? 'bg-emerald-400' : 'bg-white/20'}`} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{who(e)}</div>
                <div className="truncate text-[11px] text-muted">
                  {e.eligible ? 'Ishtirokchi' : [!e.subscribed && "obuna yo'q", !e.steamid && 'Steam ulanmagan'].filter(Boolean).join(' · ') || "Bu rozigrishga qo'shilmagan"}
                  {e.steamName ? ` · ${e.steamName}` : ''}
                </div>
              </div>
              <button type="button" onClick={() => { setTarget(e); setSkin(''); }} className="flex-none rounded-lg border border-line px-2.5 py-1 text-xs text-white/80 hover:border-white/40">Yutuq</button>
            </div>
          ))}
        </div>
      </Step>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/25 p-4">
        <p className="text-xs text-muted">Yangi rozigrish oldidan ishtirokchilar va g'oliblar ro'yxatini nolga tushiradi.</p>
        <button type="button" disabled={busy} onClick={reset} className="rounded-xl border border-rose-400/40 px-4 py-2 text-sm font-medium text-rose-300 hover:bg-rose-400/10 disabled:opacity-50">Nolga tushirish</button>
      </div>
    </div>
  );
}
