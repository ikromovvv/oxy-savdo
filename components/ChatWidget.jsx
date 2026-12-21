'use client';

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useStore } from './StoreProvider';
import { dayLabel, newDay } from '@/lib/chatDays';
import DealThumb from './DealThumb';
import { ask } from '@/lib/dialog';
import CopyText from '@/components/CopyText';

const QUICK = ['Skin sotmoqchiman', "Balans to'ldirmoqchiman", 'Buyurtma haqida savol'];
// Buyurtma xabaridagi "• Nomi × 1 — narx" qatorlari: nomi bosilsa skin sahifasiga o'tadi
const hrefOf = (it) => (it.kind === 'tgskin' ? `/telegram-skinlar/${encodeURIComponent(it.id)}` : `/mahsulot/${encodeURIComponent(it.id)}`);
function OrderText({ m, onGo }) {
  const lines = String(m.text || '').split('\n');
  let idx = -1;
  return (
    <div className="whitespace-pre-line">
      {lines.map((ln, i) => {
        if (i === 0 && m.ref) {
          // sarlavha ("Buyurtma OXY-...") — bosilsa profildagi buyurtmalarim sahifasi ochiladi
          return (
            <div key={i}>
              <Link href="/buyurtmalarim" onClick={onGo} className="font-semibold underline decoration-emerald-300/40 underline-offset-2 hover:decoration-emerald-200">
                {ln}
              </Link>
            </div>
          );
        }
        if (!ln.startsWith('• ')) return <div key={i}>{ln}</div>;
        idx += 1;
        const it = m.items?.[idx];
        const name = ln.slice(2).split(' × ')[0];
        const href = it ? hrefOf(it) : `/skinlar?q=${encodeURIComponent(name)}`;
        return (
          <div key={i} className="my-1 flex items-center gap-2">
            {it?.image ? <DealThumb src={it.image} className="h-11 w-14" /> : '•'}
            <span className="min-w-0">
              <Link href={href} onClick={onGo} className="underline decoration-emerald-300/40 underline-offset-2 hover:decoration-emerald-200">
                {name}
              </Link>
              {ln.slice(2 + name.length)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

const timeOf = (ts) => {
  try {
    return new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

// Rasmni brauzerda JPEG'ga siqadi (eng uzun tomon 1600px, ~550KB gacha) -> data URL
async function compressImage(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * scale));
  c.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  let q = 0.82;
  let blob;
  for (;;) {
    blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
    if (!blob || blob.size <= 550 * 1024 || q <= 0.4) break;
    q -= 0.1;
  }
  if (!blob || blob.size > 650 * 1024) throw new Error('big');
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });
}

const ChatIcon = (p) => (
  <svg viewBox="0 0 24 24" {...p}>
    <path fill="currentColor" d="M12 2.5c5.25 0 9.5 3.9 9.5 8.75S17.25 20 12 20c-1.1 0-2.15-.17-3.12-.49l-3.9 1.95c-.5.25-1.05-.2-.9-.74l.95-3.46C3.6 15.8 2.5 13.6 2.5 11.25 2.5 6.4 6.75 2.5 12 2.5Z" />
    <circle cx="8.2" cy="11.2" r="1.3" fill="#fff" />
    <circle cx="12" cy="11.2" r="1.3" fill="#fff" />
    <circle cx="15.8" cy="11.2" r="1.3" fill="#fff" />
  </svg>
);

// embedded — savdo sahifasi ichida doim ochiq panel
export default function ChatWidget({ embedded = false }) {
  const pathname = usePathname();
  const { user, lang } = useStore();
  const [open, setOpen] = useState(embedded);
  const [messages, setMessages] = useState([]);
  const [unread, setUnread] = useState(0);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');
  const [pending, setPending] = useState(null); // tanlangan rasm (data URL)
  const fileRef = useRef(null);
  const lastAt = useRef(0);
  const listRef = useRef(null);
  const openRef = useRef(false);
  openRef.current = open;

  const hidden = pathname?.startsWith('/admin') || pathname?.startsWith('/rozigrish/app') || (!embedded && pathname === '/savdo');

  const poll = useCallback(async () => {
    try {
      const r = await fetch(`/api/chat?after=${lastAt.current}${openRef.current ? '&open=1' : ''}`, { cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      if (d.messages?.length) {
        lastAt.current = Math.max(lastAt.current, ...d.messages.map((m) => m.at));
        setMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          return [...prev, ...d.messages.filter((m) => !seen.has(m.id))];
        });
      }
      if (d.ids) {
        // boshqa tomonda o'chirilgan xabarlar ochiq oynadan ham ketadi
        const alive = new Set(d.ids);
        setMessages((prev) => (prev.every((m) => alive.has(m.id)) ? prev : prev.filter((m) => alive.has(m.id))));
      }
      setUnread(openRef.current ? 0 : d.unread || 0);
    } catch {
      /* tarmoq xatosi — keyingi so'rovda qayta uriniladi */
    }
  }, []);

  // yopiq: 30 soniyada bir marta (faqat o'qilmaganlar soni), ochiq: 4 soniyada bir marta
  useEffect(() => {
    if (!user || hidden) return undefined;
    poll();
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') poll();
    }, open ? 4000 : 30000);
    return () => clearInterval(id);
  }, [user, hidden, open, poll]);

  // yuqoridagi eski xabarni o'qiyotganda pastga sakratmaymiz
  const stick = useRef(true);
  const toBottom = () => {
    if (stick.current) listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  };
  useEffect(() => {
    stick.current = true;
  }, [open]);
  useEffect(() => {
    if (open) toBottom();
  }, [messages, open]);

  // sotish sahifasidan "Chatni ochish" havolasi uchun
  useEffect(() => {
    const h = () => setOpen(true);
    window.addEventListener('oxy:open-chat', h);
    return () => window.removeEventListener('oxy:open-chat', h);
  }, []);

  async function remove(id) {
    if (!(await ask("Xabar o'chirilsinmi?", { ok: "O'chirish", danger: true }))) return;
    const r = await fetch(`/api/chat?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => null);
    if (r?.ok) setMessages((prev) => prev.filter((m) => m.id !== id));
    else setErr("O'chirib bo'lmadi");
  }

  async function pickFile(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setErr('');
    if (!/^image\//.test(f.type)) {
      setErr('Faqat rasm yuborish mumkin');
      return;
    }
    try {
      setPending(await compressImage(f));
    } catch {
      setErr("Rasmni tayyorlab bo'lmadi. Boshqa rasm tanlang");
    }
  }

  async function send(t) {
    const body = String(t ?? text).trim();
    const image = typeof t === 'string' ? null : pending;
    if ((!body && !image) || sending) return;
    setSending(true);
    setErr('');
    try {
      const r = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: body, ...(image ? { image } : {}) }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(r.status === 429 ? "Juda tez yozyapsiz, biroz kuting" : "Yuborib bo'lmadi, qayta urinib ko'ring");
      lastAt.current = Math.max(lastAt.current, d.message.at);
      stick.current = true;
      setMessages((prev) => [...prev, d.message]);
      setText('');
      setPending(null);
    } catch (e) {
      setErr(e.message);
    } finally {
      setSending(false);
    }
  }

  if (hidden) return null;

  return (
    <>
      {!embedded && (
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Chatni yopish' : 'Chat'}
        className={`${!open && unread > 0 ? 'chat-fab-ring ' : ''}chat-fab fixed bottom-4 right-4 z-[55] flex h-14 items-center justify-center gap-2 rounded-full border border-white/60 bg-gradient-to-b from-white to-zinc-200 text-ink transition duration-200 hover:-translate-y-0.5 active:scale-95 sm:bottom-6 sm:right-6 ${open ? 'w-14 max-sm:hidden' : 'w-14 sm:w-auto sm:pl-4 sm:pr-5'}`}
      >
        {open ? (
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        ) : (
          <>
            <ChatIcon className="h-7 w-7" />
            <span className="hidden text-sm font-semibold sm:inline">{{ ru: 'Админ', kk: 'Админ', zh: '管理员' }[lang] || 'Admin'}</span>
          </>
        )}
        {!open && unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>
        )}
      </button>
      )}

      {open && (
        <div className={embedded ? 'flex h-[560px] flex-col overflow-hidden rounded-3xl border border-line bg-ink' : 'chat-panel-in fixed inset-x-0 top-0 z-[60] flex h-[100dvh] flex-col overflow-hidden bg-ink sm:inset-x-auto sm:top-auto sm:bottom-24 sm:right-6 sm:h-auto sm:max-h-[min(560px,calc(100vh-7rem))] sm:w-[380px] sm:rounded-3xl sm:border sm:border-line sm:shadow-[0_20px_60px_rgba(0,0,0,0.6)]'}>
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-sm font-bold text-ink">O</span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">OXY admin</div>
              <div className="text-[11px] text-muted">Admin odatda tez javob beradi</div>
            </div>
            {!embedded && (
              <button type="button" onClick={() => setOpen(false)} aria-label="Chatni yopish" className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-line text-white/75 sm:hidden">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            )}
          </div>

          {!user ? (
            <div className="grid flex-1 place-items-center p-6 text-center">
              <div>
                <p className="text-sm leading-relaxed text-muted">Adminga yozish uchun avval Steam orqali kiring. Parol kerak emas.</p>
                <a href="/api/auth/steam/login" className="btn-primary mt-4 inline-flex text-sm">Steam orqali kirish</a>
              </div>
            </div>
          ) : (
            <>
              <div
                ref={listRef}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
                }}
                onLoadCapture={toBottom} // rasm yuklanib ro'yxat uzaysa ham pastda qolamiz
                className="admin-scroll min-h-[220px] flex-1 space-y-2 overflow-y-auto overscroll-contain px-4 py-4"
              >
                {messages.length === 0 && (
                  <div className="rounded-2xl bg-white/5 px-3.5 py-2.5 text-sm leading-relaxed text-white/80">
                    Salom! Skin sotish, balans yoki buyurtma bo'yicha savolingizni yozing. Admin shu yerda javob beradi.
                  </div>
                )}
                {messages.map((m, i) => (
                  <Fragment key={m.id}>
                  {newDay(messages, i) && <div className="py-1 text-center"><span className="rounded-full bg-white/10 px-3 py-1 text-[11px] text-white/70">{dayLabel(m.at)}</span></div>}
                  {m.from === 'system' ? (
                    <div className="chat-msg-in rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-100">
                      {m.kind === 'order' ? <OrderText m={m} onGo={() => setOpen(false)} /> : <div className="whitespace-pre-line"><CopyText text={m.text} /></div>}
                      {m.kind === 'sell' && m.items?.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {m.items.slice(0, 12).map((it, j) => <DealThumb key={j} src={it.image} className="h-12 w-16" />)}
                        </div>
                      )}
                      {m.kind === 'order' && (
                        <Link href="/buyurtmalarim" onClick={() => setOpen(false)} className="mt-2 inline-block rounded-lg border border-emerald-300/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-300/10">
                          Buyurtmalarimni ochish
                        </Link>
                      )}
                      <div className="mt-1 text-[10px] opacity-60">{timeOf(m.at)}</div>
                    </div>
                  ) : (
                    <div className={`chat-msg-in group flex items-center gap-1.5 ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                      {m.from === 'user' && (
                        <button type="button" onClick={() => remove(m.id)} aria-label="Xabarni o'chirish" className="grid h-7 w-7 flex-none place-items-center rounded-full text-xs text-muted opacity-60 hover:bg-white/5 hover:text-rose-400 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100">✕</button>
                      )}
                      <div className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${m.from === 'user' ? 'bubble-light rounded-br-md bg-white text-ink' : 'rounded-bl-md bg-white/10 text-white'}`}>
                        {m.img && (
                          <a href={`/api/chat/img/${m.img}`} target="_blank" rel="noreferrer" className="mb-1 block">
                            <img src={`/api/chat/img/${m.img}`} alt="Rasm" loading="lazy" className="max-h-56 w-full rounded-xl object-cover" />
                          </a>
                        )}
                        {m.text && <div className="whitespace-pre-wrap break-words"><CopyText text={m.text} /></div>}
                        <div className={`mt-0.5 text-[10px] ${m.from === 'user' ? 'text-ink/50' : 'text-white/45'}`}>{timeOf(m.at)}</div>
                      </div>
                    </div>
                  )}
                  </Fragment>
                ))}
              </div>

              {messages.length === 0 && (
                <div className="flex flex-wrap gap-1.5 px-4 pb-2">
                  {QUICK.map((q) => (
                    <button key={q} onClick={() => send(q)} className="rounded-full border border-line px-3 py-1.5 text-xs text-white/80 transition hover:border-white/30 hover:text-white">
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {err && <p className="px-4 pb-1 text-xs text-rose-400">{err}</p>}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="flex flex-wrap items-end gap-2 border-t border-line p-3"
              >
                {pending && (
                  <div className="relative w-full">
                    <img src={pending} alt="Tanlangan rasm" className="h-20 rounded-xl border border-line object-cover" />
                    <button
                      type="button"
                      onClick={() => setPending(null)}
                      className="ml-2 align-top text-xs text-muted underline hover:text-white"
                    >
                      Olib tashlash
                    </button>
                  </div>
                )}
                <input ref={fileRef} type="file" accept="image/*" onChange={pickFile} className="hidden" />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  aria-label="Rasm biriktirish (to'lov cheki)"
                  title="Rasm biriktirish (to'lov cheki)"
                  className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-line text-white/75 transition hover:border-white/30 hover:text-white"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m21 11.5-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.9-8.9a3.7 3.7 0 0 1 5.2 5.2l-8.9 8.9a1.8 1.8 0 0 1-2.6-2.6l8.2-8.2" /></svg>
                </button>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                  rows={1}
                  maxLength={1000}
                  placeholder="Xabar yozing…"
                  className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-line bg-white/5 px-3 py-2 text-base outline-none focus:border-white/30 sm:text-sm"
                />
                <button type="submit" disabled={sending || (!text.trim() && !pending)} aria-label="Yuborish" className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-white text-ink transition disabled:opacity-40">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m22 2-7 20-4-9-9-4 20-7Z" /></svg>
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}
