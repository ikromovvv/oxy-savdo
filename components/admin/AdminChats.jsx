'use client';

import { compressImage } from '@/lib/compressImage';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Icon, Svg } from './ui';
import OrderSkins from './OrderSkins';
import SellThumbs from './SellThumbs';
import OrderActions from './OrderActions';
import AdminAutoReply from './AdminAutoReply';
import { dayLabel, newDay } from '@/lib/chatDays';
import { poll } from '@/lib/poll';
import { ask } from '@/lib/dialog';
import CopyText from '@/components/CopyText';
import Check from './Check';

const toggle = (set, id) => {
  const n = new Set(set);
  n.has(id) ? n.delete(id) : n.add(id);
  return n;
};

// tanlash rejimidagi pastki panel
function PickBar({ count, all, onAll, onDelete, onCancel, busy }) {
  return (
    <div className="flex flex-none flex-wrap items-center gap-2 border-t border-line bg-white/[0.03] p-3">
      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-white/80">
        <Check checked={all} onChange={onAll} label="Hammasini tanlash" />
        {count ? `${count} ta tanlandi` : 'Hammasi'}
      </label>
      <button type="button" onClick={onCancel} className="ml-auto rounded-xl border border-line px-3 py-2 text-xs font-medium text-white/80 hover:bg-white/10">Bekor</button>
      <button type="button" disabled={!count || busy} onClick={onDelete} className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-400 disabled:opacity-40">O'chirish</button>
    </div>
  );
}

const timeOf = (ts) => {
  try {
    const d = new Date(ts);
    const today = new Date().toDateString() === d.toDateString();
    return today
      ? d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

function Avatar({ t, size = 'h-10 w-10' }) {
  return t.avatar ? (
    <img src={t.avatar} alt="" className={`${size} flex-none rounded-xl object-cover`} />
  ) : (
    <span className={`${size} grid flex-none place-items-center rounded-xl bg-white/10 text-sm font-bold`}>{(t.name || '?')[0]?.toUpperCase()}</span>
  );
}

export default function AdminChats({ onGo }) {
  const [threads, setThreads] = useState(null);
  const [active, setActive] = useState(null); // steamid
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [pending, setPending] = useState(null); // yuboriladigan rasm (data URL)
  const fileRef = useRef(null);
  const [err, setErr] = useState('');
  const [query, setQuery] = useState('');
  const [onlyWaiting, setOnlyWaiting] = useState(false);
  const [quick, setQuick] = useState([]); // tayyor javoblar
  const [commands, setCommands] = useState([]); // «/» ro'yxati
  const [pick, setPick] = useState(0);
  const [slashOff, setSlashOff] = useState(false); // Esc bosilgan
  const [autoOpen, setAutoOpen] = useState(false); // avto javoblar oynasi
  const [skinsRef, setSkinsRef] = useState(null); // katalog oynasi ochilgan buyurtma
  const closeSkins = useCallback(() => setSkinsRef(null), []);
  const [picked, setPicked] = useState(null); // tanlangan suhbatlar (null — rejim o'chiq)
  const [marked, setMarked] = useState(null); // tanlangan xabarlar
  const [deleting, setDeleting] = useState(false);
  useEffect(() => setMarked(null), [active]);
  // boshqa suhbatga o'tganda rasm adashib o'sha odamga ketmasin
  useEffect(() => setPending(null), [active]);
  const lastAt = useRef(0);
  const listRef = useRef(null);
  const activeRef = useRef(null);
  activeRef.current = active;

  const loadThreads = useCallback(async () => {
    try {
      const r = await fetch('/api/admin/chats', { cache: 'no-store' });
      if (!r.ok) throw new Error();
      const d = await r.json();
      setThreads(d.threads || []);
    } catch {
      setErr("Suhbatlarni yuklab bo'lmadi");
    }
  }, []);

  const loadMessages = useCallback(async (id, reset = false) => {
    if (!id) return;
    try {
      const r = await fetch(`/api/admin/chats?steamid=${id}&after=${reset ? 0 : lastAt.current}`, { cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      if (activeRef.current !== id) return;
      if (d.ids && !reset) {
        const alive = new Set(d.ids);
        setMessages((prev) => (prev.every((m) => alive.has(m.id)) ? prev : prev.filter((m) => alive.has(m.id))));
      }
      if (d.messages?.length) {
        lastAt.current = Math.max(lastAt.current, ...d.messages.map((m) => m.at));
        setMessages((prev) => {
          const base = reset ? [] : prev;
          const seen = new Set(base.map((m) => m.id));
          return [...base, ...d.messages.filter((m) => !seen.has(m.id))];
        });
      } else if (reset) {
        setMessages([]);
      }
    } catch {
      /* keyingi urinishda */
    }
  }, []);

  const loadQuick = useCallback(() => {
    fetch('/api/admin/autoreply', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        const s = d.settings || {};
        const rules = s.rules || [];
        setQuick(rules);
        setCommands(
          [
            ...rules.map((r, i) => ({ cmd: r.cmd || (r.keywords || '').split(',')[0].trim().toLowerCase().replace(/\s+/g, '') || `javob${i + 1}`, text: r.text })),
            ...[['salom', s.greeting], ['buyurtma', s.order], ['ariza', s.sell]].map(([cmd, v]) => ({ cmd, text: v?.text })),
          ].filter((c) => c.text)
        );
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    loadQuick();
  }, [loadQuick]);

  useEffect(() => {
    loadThreads();
    return poll(loadThreads, { visible: 20000 });
  }, [loadThreads]);

  useEffect(() => {
    if (!active) return undefined;
    lastAt.current = 0;
    setMessages([]);
    loadMessages(active, true).then(loadThreads);
    return poll(() => loadMessages(active), { visible: 8000 });
  }, [active, loadMessages, loadThreads]);

  // yuqoridagi eski xabarni o'qiyotganda pastga sakratmaymiz
  const stick = useRef(true);
  useEffect(() => {
    stick.current = true;
  }, [active, autoOpen]);
  useEffect(() => {
    if (stick.current) listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages]);

  // «/» bilan boshlangan bitta so'z — buyruq qidiruvi
  const slash = !slashOff && /^\/(\S*)$/.exec(text);
  const found = slash ? commands.filter((c) => c.cmd.includes(slash[1].toLowerCase()) || c.text.toLowerCase().includes(slash[1].toLowerCase())) : [];
  const at = Math.min(pick, Math.max(0, found.length - 1));
  const choose = (c) => {
    setText(c.text);
    setPick(0);
  };

  async function attach(file) {
    if (!file?.type?.startsWith('image/')) return;
    const forThread = activeRef.current;
    setErr('');
    try {
      const data = await compressImage(file);
      if (activeRef.current === forThread) setPending(data);
    } catch {
      setErr("Rasmni tayyorlab bo'lmadi. Boshqa rasm tanlang");
    }
  }
  const fileFrom = (e, list) => {
    const f = [...(list || [])].find((x) => x.type.startsWith('image/'));
    if (!f) return;
    e.preventDefault();
    attach(f);
  };

  async function send() {
    const body = text.trim();
    const image = pending;
    if ((!body && !image) || sending || !active) return;
    setSending(true);
    setErr('');
    try {
      const r = await fetch('/api/admin/chats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ steamid: active, text: body, ...(image ? { image } : {}) }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error('send');
      lastAt.current = Math.max(lastAt.current, d.message.at);
      setMessages((prev) => [...prev, d.message]);
      setText('');
      setPending(null);
      stick.current = true;
      loadThreads();
    } catch {
      setErr("Yuborib bo'lmadi");
    } finally {
      setSending(false);
    }
  }

  async function remove(id) {
    if (!(await ask("Xabar butunlay o'chirilsinmi?", { ok: "O'chirish", danger: true }))) return;
    const r = await fetch(`/api/admin/chats?steamid=${active}&id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => null);
    if (!r?.ok) return setErr("O'chirib bo'lmadi");
    setMessages((prev) => prev.filter((m) => m.id !== id));
    loadThreads();
  }

  async function bulkDelete(body) {
    setDeleting(true);
    setErr('');
    const r = await fetch('/api/admin/chats', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    setDeleting(false);
    if (!r?.ok) setErr("O'chirib bo'lmadi");
    return Boolean(r?.ok);
  }

  async function removeThreads() {
    const ids = shown.map((t) => t.steamid).filter((id) => picked.has(id));
    if (!(await ask(`${ids.length} ta suhbat butunlay o'chirilsinmi?\nHamma xabarlari mijoz tomonida ham yo'qoladi. Qaytarib bo'lmaydi.`, { ok: "O'chirish", danger: true }))) return;
    if (!(await bulkDelete({ steamids: ids }))) return;
    if (ids.includes(active)) setActive(null);
    setPicked(null);
    loadThreads();
  }

  async function removeMarked() {
    const ids = messages.map((m) => m.id).filter((id) => marked.has(id));
    if (!(await ask(`${ids.length} ta xabar butunlay o'chirilsinmi?\nMijoz tomonida ham yo'qoladi.`, { ok: "O'chirish", danger: true }))) return;
    if (!(await bulkDelete({ steamid: active, ids }))) return;
    const gone = new Set(ids);
    setMessages((prev) => prev.filter((m) => !gone.has(m.id)));
    setMarked(null);
    loadThreads();
  }

  const cur = (threads || []).find((t) => t.steamid === active);
  const opened = Boolean(cur) && !autoOpen;
  const bodyRef = useRef(null);
  useEffect(() => {
    if (!opened || !bodyRef.current) return undefined;
    const ro = new ResizeObserver(() => {
      if (stick.current) listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
    });
    ro.observe(bodyRef.current);
    ro.observe(listRef.current);
    return () => ro.disconnect();
  }, [opened, active]);
  const waiting = (t) => t.needsReply ?? t.lastFrom !== 'admin';
  const waitingCount = (threads || []).filter(waiting).length;
  const q = query.trim().toLowerCase();
  const shown = (threads || []).filter((t) => (!onlyWaiting || waiting(t)) && (!q || `${t.name} ${t.steamid} ${t.last}`.toLowerCase().includes(q)));

  return (
    <div className="grid h-[calc(100dvh-5.5rem)] min-h-[360px] grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden rounded-2xl border border-line md:grid-cols-[340px_minmax(0,1fr)]">
      {skinsRef && <OrderSkins orderRef={skinsRef} onClose={closeSkins} />}
      {/* suhbatlar ro'yxati */}
      <div className={`flex min-h-0 flex-col border-line md:border-r ${active || autoOpen ? 'hidden md:flex' : 'flex'}`}>
        <div className="space-y-2 border-b border-line p-3">
          <div className="flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Qidirish: ism, SteamID, xabar"
              className="min-w-0 flex-1 rounded-xl border border-line bg-white/5 px-3 py-2 text-base outline-none focus:border-white/30 md:text-sm"
            />
            <button type="button" onClick={() => setPicked((p) => (p ? null : new Set()))} className={`flex-none rounded-xl border px-3 text-xs font-medium ${picked ? 'border-white bg-white text-ink' : 'border-line text-white/80 hover:bg-white/10'}`}>
              Tanlash
            </button>
          </div>
          <div className="flex gap-1.5 text-[11px] font-semibold">
            <button type="button" onClick={() => setOnlyWaiting(false)} className={`rounded-full px-2.5 py-1 ${onlyWaiting ? 'bg-white/10 text-muted' : 'bg-white text-ink'}`}>
              {threads ? `Hammasi (${threads.length})` : 'Yuklanmoqda…'}
            </button>
            <button type="button" onClick={() => setOnlyWaiting(true)} className={`rounded-full px-2.5 py-1 ${onlyWaiting ? 'bg-amber-400 text-ink' : 'bg-white/10 text-muted'}`}>
              Javob kutmoqda ({waitingCount})
            </button>
            <button type="button" onClick={() => setAutoOpen(true)} className="ml-auto rounded-full border border-line px-2.5 py-1 text-white/80 hover:bg-white/10">
              ⚡ Avto javob
            </button>
          </div>
        </div>
        <div className="admin-scroll min-h-0 flex-1 overflow-y-auto">
          {threads && threads.length === 0 && <p className="p-6 text-center text-sm text-muted">Hali xabar yo'q. Foydalanuvchi saytdagi chat tugmasidan yozsa, shu yerda ko'rinadi.</p>}
          {threads?.length > 0 && shown.length === 0 && <p className="p-6 text-center text-sm text-muted">Bu bo'limda suhbat yo'q.</p>}
          {shown.map((t) => (
            <button
              key={t.steamid}
              onClick={() => {
                if (picked) return setPicked((p) => toggle(p, t.steamid));
                setAutoOpen(false);
                setActive(t.steamid);
              }}
              aria-pressed={picked ? picked.has(t.steamid) : undefined}
              className={`flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left transition hover:bg-white/[0.04] ${picked?.has(t.steamid) ? 'bg-rose-500/10' : active === t.steamid ? 'bg-white/[0.07]' : ''}`}
            >
              {picked && <Check checked={picked.has(t.steamid)} onChange={() => {}} label={t.name || t.steamid} className="pointer-events-none" />}
              <Avatar t={t} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold">{t.name || t.steamid}</span>
                  {waiting(t) && <span className="h-2 w-2 flex-none rounded-full bg-amber-400" title="Javob kutmoqda" />}
                  {t.hasSell && <span className="rounded bg-emerald-400/15 px-1.5 text-[10px] font-semibold text-emerald-300">sotish</span>}
                  {t.hasOrder && <span className="rounded bg-sky-400/15 px-1.5 text-[10px] font-semibold text-sky-300">buyurtma</span>}
                </div>
                <div className="truncate text-xs text-muted">{t.lastFrom === 'admin' ? 'Siz: ' : ''}{t.last}</div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="text-[10px] text-muted">{timeOf(t.updatedAt)}</span>
                {t.unreadAdmin > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">{t.unreadAdmin}</span>}
              </div>
            </button>
          ))}
        </div>
        {picked && (
          <PickBar
            count={shown.filter((t) => picked.has(t.steamid)).length}
            all={shown.length > 0 && shown.every((t) => picked.has(t.steamid))}
            onAll={() => setPicked(shown.every((t) => picked.has(t.steamid)) ? new Set() : new Set(shown.map((t) => t.steamid)))}
            onDelete={removeThreads}
            onCancel={() => setPicked(null)}
            busy={deleting}
          />
        )}
      </div>

      {/* suhbat */}
      <div className={`min-h-0 flex-col ${active || autoOpen ? 'flex' : 'hidden md:flex'}`}>
        {autoOpen ? (
          <>
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <span className="text-sm font-semibold">Avto javoblar</span>
              <button type="button" onClick={() => setAutoOpen(false)} aria-label="Yopish" className="grid h-9 w-9 place-items-center rounded-lg border border-line text-white/80 hover:text-white">✕</button>
            </div>
            <div className="admin-scroll min-h-0 flex-1 overflow-y-auto p-4">
              <AdminAutoReply onSaved={loadQuick} />
            </div>
          </>
        ) : !cur ? (
          <div className="grid flex-1 place-items-center p-6 text-sm text-muted">Suhbatni tanlang</div>
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <button onClick={() => setActive(null)} aria-label="Orqaga" className="grid h-8 w-8 place-items-center rounded-lg border border-line md:hidden">
                <Svg d={Icon.chevron} className="h-4 w-4 rotate-90" />
              </button>
              <Avatar t={cur} size="h-9 w-9" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{cur.name || cur.steamid}</div>
                <a href={`https://steamcommunity.com/profiles/${cur.steamid}`} target="_blank" rel="noreferrer" className="text-[11px] text-accent hover:underline">Steam profil ↗</a>
              </div>
              <button type="button" onClick={() => setMarked((m) => (m ? null : new Set()))} className={`rounded-xl border px-3 py-1.5 text-xs font-medium ${marked ? 'border-white bg-white text-ink' : 'border-line text-white/80 hover:bg-white/10'}`}>
                Tanlash
              </button>
              {cur.hasSell && (
                <button onClick={() => onGo?.('sells')} className="rounded-xl border border-emerald-400/40 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-400/10"><span className="sm:hidden">Arizalar</span><span className="hidden sm:inline">Sotish arizalari</span></button>
              )}
            </div>

            <div
              ref={listRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
              }}
              className="admin-scroll min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-4">
              <div ref={bodyRef} className="space-y-2">
              {messages.map((m, i) => (
                <Fragment key={m.id}>
                {newDay(messages, i) && <div className="py-1 text-center"><span className="rounded-full bg-white/10 px-3 py-1 text-[11px] text-white/70">{dayLabel(m.at)}</span></div>}
                <div
                  onClick={marked ? () => setMarked((s) => toggle(s, m.id)) : undefined}
                  className={marked ? `flex cursor-pointer items-center gap-3 rounded-2xl px-2 py-1 transition ${marked.has(m.id) ? 'bg-rose-500/10' : 'hover:bg-white/[0.04]'}` : undefined}
                >
                {marked && <Check checked={marked.has(m.id)} onChange={() => {}} label="Xabarni tanlash" className="pointer-events-none" />}
                <div className={marked ? 'pointer-events-none min-w-0 flex-1' : undefined}>
                {m.from === 'system' ? (
                  <div className="mx-auto max-w-[90%] rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-100">
                    {m.kind === 'order' && m.ref ? (
                      <>
                        {/* uzun ro'yxat qisqartiriladi — to'liq ro'yxat katalog oynasida */}
                        <div className="whitespace-pre-line">
                          {m.text.split('\n').slice(0, 6).join('\n')}
                          {m.text.split('\n').length > 6 ? '\n…' : ''}
                        </div>
                        <button
                          onClick={() => setSkinsRef(m.ref)}
                          className="mt-2 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:bg-white/90"
                        >
                          Skinlarni ko'rish
                        </button>
                        <OrderActions orderRef={m.ref} />
                      </>
                    ) : (
                      <>
                        <div className="whitespace-pre-line"><CopyText text={m.text} /></div>
                        {m.kind === 'sell' && m.ref && <SellThumbs sellId={m.ref} />}
                      </>
                    )}
                    <div className="mt-1 flex items-center gap-3 text-[10px] opacity-70">
                      <span>{timeOf(m.at)}</span>
                      <button onClick={() => remove(m.id)} className="underline">O'chirish</button>
                      {m.kind === 'sell' && <button onClick={() => onGo?.('sells')} className="underline">Arizani ochish</button>}
                      {(m.kind === 'order' || m.kind === 'paid') && <button onClick={() => onGo?.('orders')} className="underline">Buyurtmalarni ochish</button>}
                    </div>
                  </div>
                ) : (
                  <div className={`group flex items-center gap-1.5 ${m.from === 'admin' ? 'justify-end' : 'justify-start'}`}>
                    <button type="button" onClick={() => remove(m.id)} aria-label="Xabarni o'chirish" className={`grid h-7 w-7 flex-none place-items-center rounded-full text-xs text-muted opacity-60 hover:text-rose-400 sm:opacity-0 sm:group-hover:opacity-100 ${m.from === 'admin' ? '' : 'order-last'}`}>✕</button>
                    <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${m.from === 'admin' ? 'bubble-light rounded-br-md bg-white text-ink' : 'rounded-bl-md bg-white/10'}`}>
                      {m.img && (
                        <a href={`/api/chat/img/${m.img}`} target="_blank" rel="noreferrer" className="mb-1 block">
                          <img src={`/api/chat/img/${m.img}`} alt="Rasm" loading="lazy" className="max-h-64 w-full rounded-xl object-cover" />
                        </a>
                      )}
                      {m.text && <div className="whitespace-pre-wrap break-words"><CopyText text={m.text} /></div>}
                      <div className={`mt-0.5 text-[10px] ${m.from === 'admin' ? 'text-ink/50' : 'text-white/45'}`}>{m.kind === 'auto' || m.kind === 'status' ? 'avto · ' : ''}{timeOf(m.at)}</div>
                    </div>
                  </div>
                )}
                </div>
                </div>
                </Fragment>
              ))}
              </div>
            </div>

            {err && <p className="px-4 pb-1 text-xs text-rose-400">{err}</p>}
            {marked ? (
              <PickBar
                count={messages.filter((m) => marked.has(m.id)).length}
                all={messages.length > 0 && messages.every((m) => marked.has(m.id))}
                onAll={() => setMarked(messages.every((m) => marked.has(m.id)) ? new Set() : new Set(messages.map((m) => m.id)))}
                onDelete={removeMarked}
                onCancel={() => setMarked(null)}
                busy={deleting}
              />
            ) : (
              <>
              <div className="flex flex-none gap-1.5 overflow-x-auto border-t border-line px-3 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {quick.map((r) => (
                  <button key={r.id} type="button" title={r.text} onClick={() => setText(r.text)} className="max-w-[220px] flex-none truncate rounded-full border border-line px-3 py-1 text-xs text-white/80 hover:bg-white/10">
                    {r.text}
                  </button>
                ))}
                <button type="button" onClick={() => setAutoOpen(true)} className="flex-none rounded-full border border-dashed border-line px-3 py-1 text-xs text-muted hover:text-white">
                  + Javob qo'shish
                </button>
              </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              onPaste={(e) => fileFrom(e, e.clipboardData?.files)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); fileFrom(e, e.dataTransfer?.files); }}
              className="relative flex flex-wrap items-end gap-2 border-t border-line p-3"
            >
              {pending && (
                <div className="flex w-full items-start gap-2">
                  <img src={pending} alt="Tanlangan rasm" className="h-20 rounded-xl border border-line object-cover" />
                  <button type="button" onClick={() => setPending(null)} className="text-xs text-muted underline hover:text-white">Olib tashlash</button>
                </div>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { attach(e.target.files?.[0]); e.target.value = ''; }} />
              <button type="button" onClick={() => fileRef.current?.click()} aria-label="Rasm biriktirish" title="Rasm biriktirish" className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-line text-lg hover:border-white/40">📎</button>
              {slash && (
                <div className="admin-scroll absolute inset-x-3 bottom-full z-10 mb-2 max-h-64 overflow-y-auto rounded-2xl border border-line bg-panel p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.6)]">
                  <div className="px-2.5 py-1 text-[11px] font-semibold text-muted">Tayyor javoblar</div>
                  {found.map((c, i) => (
                    <button
                      key={`${c.cmd}-${i}`}
                      type="button"
                      ref={i === at ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
                      onMouseEnter={() => setPick(i)}
                      onClick={() => choose(c)}
                      className={`flex w-full items-baseline gap-3 rounded-xl px-2.5 py-2 text-left text-sm ${i === at ? 'bg-white/10' : ''}`}
                    >
                      <span className="flex-none font-semibold">/{c.cmd}</span>
                      <span className="truncate text-xs text-muted">{c.text}</span>
                    </button>
                  ))}
                  {found.length === 0 && <p className="px-2.5 py-2 text-xs text-muted">Bunday buyruq yo'q.</p>}
                </div>
              )}
              <textarea
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setPick(0);
                  if (!e.target.value.startsWith('/')) setSlashOff(false);
                }}
                onKeyDown={(e) => {
                  if (found.length) {
                    const move = { ArrowDown: 1, ArrowUp: -1 }[e.key];
                    if (move) {
                      e.preventDefault();
                      return setPick((at + move + found.length) % found.length);
                    }
                    if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
                      e.preventDefault();
                      return choose(found[at]);
                    }
                  }
                  if (slash && e.key === 'Escape') return setSlashOff(true);
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={1}
                maxLength={1000}
                placeholder="Javob yozing…  ( / — tayyor javoblar )"
                className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-line bg-white/5 px-3 py-2 text-base outline-none focus:border-white/30 md:text-sm"
              />
              <button type="submit" disabled={sending || (!text.trim() && !pending)} className="btn-primary text-sm disabled:opacity-40">Yuborish</button>
            </form>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
