'use client';

// Bosh sahifa (landing): hero + qalqib turuvchi skinlar, statistika, mashhur skinlar (tablar), kategoriyalar.
// Barcha ma'lumot /api/skins dan (CDN keshlangan) olinadi.

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from './StoreProvider';
import Reveal from './Reveal';
import { ArrowRight } from './icons';
import { formatPrice } from '@/lib/products';
import { rarityInfo, wearInfo } from '@/lib/skinMeta';
import { WEAR_TIERS } from '@/lib/skinMeta';
import { pick } from '@/lib/i18n';

const TXT = {
  uz: {
    pill: "O'zbekistondagi o'yinchilar uchun skin do'koni",
    h1a: 'CS2 skinlar',
    h1b: "O'zbekistonda",
    sub: "Narxlar so'mda. Skin Steam'ga yetkaziladi.",
    desc: "Pichoqlar, qo'lqoplar, miltiqlar va boshqalar. Click yoki Payme bilan to'lang, xorijiy karta kerak emas.",
    open: 'Bozorni ochish',
    sell: 'Skin sotish',
    payWith: "To'lov:",
    s1: 'skin katalogda',
    s2: "so'mda to'lov usuli",
    s3: "so'm dan, bitta skin",
    s4: 'sayt 7 tilda',
    popKicker: 'HOZIR SOTUVDA',
    popTitle: 'Mashhur CS2 skinlar',
    tabs: ['Mashhur', 'Pichoqlar', "Qo'lqoplar", "100 000 so'mgacha"],
    pcs: 'ta',
    catKicker: 'KATALOG',
    catTitle: 'CS2 da nima sotib olish mumkin',
    all: 'Butun katalog',
    from: 'dan',
    cats: { knife: 'Pichoqlar', gloves: "Qo'lqoplar", rifle: 'Vintovkalar', pistol: 'Pistoletlar', smg: 'SMG', heavy: "Og'ir qurol" },
  },
  ru: {
    pill: 'Магазин скинов для игроков Узбекистана',
    h1a: 'CS2 скины',
    h1b: 'в Узбекистане',
    sub: 'Цены в сумах. Скин приходит в Steam.',
    desc: 'Ножи, перчатки, винтовки и многое другое. Оплата через Click или Payme, зарубежная карта не нужна.',
    open: 'Открыть магазин',
    sell: 'Продать скины',
    payWith: 'Оплата:',
    s1: 'скинов в каталоге',
    s2: 'способа оплаты в сумах',
    s3: 'сум за скин, от',
    s4: 'сайт на 7 языках',
    popKicker: 'СЕЙЧАС В НАЛИЧИИ',
    popTitle: 'Популярные CS2 скины',
    tabs: ['Популярные', 'Ножи', 'Перчатки', 'До 100 000 сум'],
    pcs: 'шт',
    catKicker: 'КАТАЛОГ',
    catTitle: 'Что купить в CS2',
    all: 'Весь каталог',
    from: 'от',
    cats: { knife: 'Ножи', gloves: 'Перчатки', rifle: 'Винтовки', pistol: 'Пистолеты', smg: 'ПП', heavy: 'Тяжёлое' },
  },
  en: {
    pill: 'A skin shop for players in Uzbekistan',
    h1a: 'CS2 skins',
    h1b: 'in Uzbekistan',
    sub: 'Prices in UZS. The skin arrives in Steam.',
    desc: 'Knives, gloves, rifles and more. Pay with Click or Payme, no foreign card needed.',
    open: 'Open the market',
    sell: 'Sell skins',
    payWith: 'Pay with:',
    s1: 'skins in the catalogue',
    s2: 'ways to pay in UZS',
    s3: 'UZS per skin, from',
    s4: 'the site in 7 languages',
    popKicker: 'IN STOCK NOW',
    popTitle: 'Popular CS2 skins',
    tabs: ['Popular', 'Knives', 'Gloves', 'Under 100,000 UZS'],
    pcs: 'pcs',
    catKicker: 'CATALOGUE',
    catTitle: 'What to buy in CS2',
    all: 'Whole catalogue',
    from: 'from',
    cats: { knife: 'Knives', gloves: 'Gloves', rifle: 'Rifles', pistol: 'Pistols', smg: 'SMGs', heavy: 'Heavy' },
  },
};

const num = (n) => new Intl.NumberFormat('ru-RU').format(n);
const TAB_QUERY = [
  'sort=count_desc',
  'weaponType=knife&sort=count_desc',
  'weaponType=gloves&sort=count_desc',
  'priceTo=100000&sort=count_desc',
];
const WEAR_COLOR = { FN: 'text-emerald-400', MW: 'text-lime-400', FT: 'text-yellow-400', WW: 'text-orange-400', BS: 'text-rose-400' };

// Kursor bo'yicha og'ish (faqat sichqoncha bor qurilmalarda ishlaydi)
function tiltMove(e, lift = 0) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const px = (e.clientX - r.left) / r.width - 0.5;
  const py = (e.clientY - r.top) / r.height - 0.5;
  el.style.transition = 'transform 90ms linear';
  el.style.transform = `perspective(700px) translateY(${lift}px) rotateX(${(-py * 11).toFixed(2)}deg) rotateY(${(px * 13).toFixed(2)}deg)`;
}
function tiltLeave(e) {
  const el = e.currentTarget;
  el.style.transition = 'transform 450ms cubic-bezier(.2,.8,.2,1)';
  el.style.transform = '';
}

// Hoverda pastdan chiqadigan tafsilot paneli: wear, rarity, mavjud soni
function HoverInfo({ p, pcs }) {
  const r = rarityInfo(p);
  const w = wearInfo(p.wear);
  const wearName = w ? WEAR_TIERS.find((x) => x.key === w.key)?.name : null;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] translate-y-full border-t border-white/10 bg-black/85 px-3 py-2 text-[11px] leading-snug backdrop-blur transition duration-300 group-hover:translate-y-0"
    >
      <div className="flex items-center gap-1.5 font-semibold" style={{ color: r.color }}>
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: r.color }} />
        {r.label}
      </div>
      <div className="mt-0.5 text-white/75">{[wearName, p.count > 0 ? `${num(p.count)} ${pcs}` : null].filter(Boolean).join(' · ')}</div>
    </div>
  );
}

async function getSkins(query, limit) {
  const r = await fetch(`/api/skins?availability=unlocked&limit=${limit}&${query}`);
  const d = await r.json();
  return { total: d.total || 0, items: Array.isArray(d.items) ? d.items : [] };
}

function Skin({ p, pcs, i = 0 }) {
  const r = rarityInfo(p);
  const w = wearInfo(p.wear);
  const parts = String(p.name || '').split(' | ');
  const weapon = parts.length > 1 ? parts[0] : '';
  const name = parts.length > 1 ? parts.slice(1).join(' | ') : p.name;
  return (
    <Link
      href={`/mahsulot/${p.id}`}
      style={{ animationDelay: `${i * 45}ms` }}
      data-pop-card={i === 0 ? 'first' : undefined}
      onMouseMove={(e) => tiltMove(e, -4)}
      onMouseLeave={tiltLeave}
      className="home-pop group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-panel transition-[border-color,box-shadow] duration-300 hover:border-white/30 hover:shadow-[0_16px_44px_rgba(0,0,0,0.5)]"
    >
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-32 opacity-70 transition duration-300 group-hover:opacity-100" style={glow(r.color)} />
      <div className="relative px-3 pt-2.5">
        {w && <span className={`text-[11px] font-bold ${WEAR_COLOR[w.key] || 'text-white/60'}`}>{w.key}</span>}
        <div className="grid h-24 place-items-center sm:h-28">
          {p.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.image} alt={p.name} loading="lazy" className="max-h-full max-w-full object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.5)] transition duration-300 group-hover:-rotate-2 group-hover:scale-110" />
          ) : null}
        </div>
        {p.count > 0 && <span className="absolute bottom-1 right-3 text-[11px] text-white/55">{num(p.count)} {pcs}</span>}
      </div>
      <div className="h-[2px] w-full" style={{ background: r.color }} />
      <div className="px-3 pb-3 pt-2.5">
        <div className="truncate text-[11px] text-muted">{weapon}</div>
        <div className="truncate text-sm font-semibold">{name}</div>
        <div className="mt-1.5 text-sm font-bold">{formatPrice(p.price)}</div>
      </div>
      <HoverInfo p={p} pcs={pcs} />
    </Link>
  );
}

// raritet rangidagi yumshoq nur (skin rasmi orqasida)
const glow = (color) => ({ background: `radial-gradient(60% 70% at 50% 55%, ${color}38, transparent 72%)` });

// raqam ko'rinishga kelganda 0 dan sanab chiqadi
function CountUp({ value, suffix = '' }) {
  const [v, setV] = useState(0);
  const [el, setEl] = useState(null);
  useEffect(() => {
    if (!el || !(value > 0)) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setV(value);
      return undefined;
    }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (t) => {
        const k = Math.min(1, (t - t0) / 1300);
        setV(Math.round(value * (1 - Math.pow(1 - k, 3))));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [el, value]);
  return <span ref={setEl}>{value > 0 ? `${num(v)}${suffix}` : '—'}</span>;
}

// Tuxum: skin kartasi ustida tebranadi, yoriladi va ichidan skin "chiqadi"
const CONFETTI = Array.from({ length: 12 }, (_, i) => {
  const ang = (i / 12) * Math.PI * 2 + (i % 2) * 0.25;
  const dist = 46 + (i % 3) * 16;
  return { x: Math.round(Math.cos(ang) * dist), y: Math.round(Math.sin(ang) * dist) - 10, r: (i * 47) % 360, w: 4 + (i % 3) * 2 };
});

function Egg({ color }) {
  return (
    <span aria-hidden className="home-egg-wrap" style={{ '--rc': color }}>
      <span className="home-egg">
        <span className="home-egg-half home-egg-top" />
        <span className="home-egg-half home-egg-bottom" />
        <span className="home-egg-flash" />
      </span>
      <span className="home-ring" />
      <span className="home-ring home-ring-2" />
      {CONFETTI.map((c, i) => (
        <span
          key={i}
          className="home-confetti"
          style={{ '--cx': `${c.x}px`, '--cy': `${c.y}px`, '--cr': `${c.r}deg`, width: c.w, height: c.w * 1.6, background: i % 3 === 0 ? 'var(--rc)' : i % 3 === 1 ? '#fff' : '#f5e9c8' }}
        />
      ))}
    </span>
  );
}

function Pill({ children }) {
  return <span className="inline-flex items-center rounded-xl border border-line bg-panel/70 px-3 py-1.5 text-xs font-semibold text-white/90">{children}</span>;
}

export default function HomeLanding() {
  const { lang } = useStore();
  const L = pick(TXT, lang);

  const [hero, setHero] = useState([]);
  const [total, setTotal] = useState(0);
  const [minPrice, setMinPrice] = useState(0);
  const [tab, setTab] = useState(0);
  const [popular, setPopular] = useState(null);
  const [cats, setCats] = useState({}); // type -> { image, min }
  const [ready, setReady] = useState(false); // hero skinlar + rasmlar to'liq yuklandi VA intro pardasi ochildi
  const [baseDelay, setBaseDelay] = useState(0.1);
  const popRef = useRef(null);
  const droppedRef = useRef(false);
  const [cta, setCta] = useState(false); // tuxumlar tugagach tugma yaltiraydi

  const markReady = () => {
    window.__oxyHeroReady = true; // intro shuni kutadi
    const root = document.documentElement;
    if (!root.classList.contains('intro-lock') || document.querySelector('.intro-root[data-phase="out"]')) {
      setBaseDelay(0.1);
      setReady(true);
      return;
    }
    // intro (OXY) hali yopiq: parda ochilishi bilan tuxumlar chiqa boshlaydi
    const start = () => {
      setBaseDelay(0.35);
      setReady(true);
    };
    window.addEventListener('oxy:intro-out', start, { once: true });
    setTimeout(start, 9000); // zaxira
  };

  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(() => setCta(true), (baseDelay + 3.9) * 1000);
    return () => clearTimeout(t);
  }, [ready, baseDelay]);

  // hero skinlari (qimmat, chiroyli) + umumiy son + eng arzon narx
  useEffect(() => {
    let alive = true;
    window.__oxyHeroReady = false;
    getSkins('sort=price_desc', 60)
      .then(({ total: t, items }) => {
        if (!alive) return;
        setTotal(t);
        // turli turdan aralashtirib 9 tasini olamiz
        const seen = {};
        const picked = [];
        for (const s of items) {
          seen[s.weaponType] = (seen[s.weaponType] || 0) + 1;
          if (seen[s.weaponType] <= 3 && s.image) picked.push(s);
          if (picked.length >= 12) break;
        }
        setHero(picked);
        // rasmlar to'liq yuklangach "tuxumdan chiqish" animatsiyasi va intro tugashi
        const imgs = picked.map(
          (x) =>
            new Promise((res) => {
              const im = new window.Image();
              im.onload = im.onerror = () => res();
              im.src = x.image;
            })
        );
        Promise.race([Promise.all(imgs), new Promise((r) => setTimeout(r, 4500))]).then(() => alive && markReady());
      })
      .catch(() => alive && markReady());
    getSkins('sort=price_asc', 1)
      .then(({ items }) => alive && items[0] && setMinPrice(items[0].price))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Mashhur skinlar ko'ringanda: birinchi skin tepadan uchib tushib, o'z joyiga qo'nadi
  useEffect(() => {
    const grid = popRef.current;
    if (!grid || !popular || !popular.length || droppedRef.current) return undefined;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || droppedRef.current) return;
        droppedRef.current = true;
        io.disconnect();
        requestAnimationFrame(() => {
          const card = grid.querySelector('[data-pop-card="first"]');
          const img = card?.querySelector('img');
          if (!img) return;
          const to = img.getBoundingClientRect();
          if (to.width < 10) return;
          const fly = document.createElement('img');
          fly.src = img.currentSrc || img.src;
          fly.alt = '';
          Object.assign(fly.style, { position: 'fixed', left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, objectFit: 'contain', zIndex: 60, pointerEvents: 'none', willChange: 'transform', filter: 'drop-shadow(0 18px 24px rgba(0,0,0,.6))' });
          const dx = innerWidth / 2 - (to.left + to.width / 2);
          const dy = -(to.top + to.height + 40);
          img.style.visibility = 'hidden';
          document.body.appendChild(fly);
          const done = () => {
            fly.remove();
            img.style.visibility = '';
          };
          fly
            .animate(
              [
                { transform: `translate(${dx}px, ${dy}px) rotate(-28deg) scale(2.2)`, opacity: 0 },
                { transform: `translate(${dx * 0.5}px, ${dy * 0.35}px) rotate(14deg) scale(1.6)`, opacity: 1, offset: 0.35 },
                { transform: 'translate(0,0) rotate(-6deg) scale(1.15)', opacity: 1, offset: 0.78 },
                { transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 },
              ],
              { duration: 1100, easing: 'cubic-bezier(.3,.7,.3,1)', delay: 150, fill: 'backwards' }
            )
            .addEventListener('finish', done);
          setTimeout(done, 2000); // zaxira
        });
      },
      { threshold: 0.35 }
    );
    io.observe(grid);
    return () => io.disconnect();
  }, [popular]);

  // mashhur skinlar (tab bo'yicha)
  useEffect(() => {
    let alive = true;
    setPopular(null);
    getSkins(TAB_QUERY[tab], 12)
      .then(({ items }) => alive && setPopular(items))
      .catch(() => alive && setPopular([]));
    return () => {
      alive = false;
    };
  }, [tab]);

  // kategoriyalar: rasm (eng qimmat) + "dan" narx
  useEffect(() => {
    let alive = true;
    for (const type of ['knife', 'gloves', 'rifle', 'pistol', 'smg', 'heavy']) {
      Promise.all([getSkins(`weaponType=${type}&sort=price_desc`, 24), getSkins(`weaponType=${type}&sort=price_asc`, 1)])
        .then(([top, low]) => {
          if (!alive) return;
          const img = top.items.find((s) => s.image)?.image || null;
          setCats((c) => ({ ...c, [type]: { image: img, min: low.items[0]?.price || 0 } }));
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, []);

  const cols = useMemo(() => [hero.slice(0, 4), hero.slice(4, 8), hero.slice(8, 12)], [hero]);

  const Cat = ({ type, big }) => {
    const c = cats[type];
    return (
      <Link
        href={`/skinlar?type=${type}`}
        className={`group relative flex flex-col justify-end overflow-hidden rounded-2xl border border-line bg-panel transition duration-300 hover:-translate-y-0.5 hover:border-white/30 ${big ? 'min-h-[200px] sm:min-h-[240px]' : 'min-h-[130px]'}`}
      >
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_80%_at_80%_50%,rgba(255,255,255,0.07),transparent_70%)] transition duration-300 group-hover:bg-[radial-gradient(60%_80%_at_80%_50%,rgba(255,255,255,0.13),transparent_70%)]" />
        {c?.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.image} alt="" loading="lazy" className={`pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 object-contain opacity-95 drop-shadow-[0_10px_18px_rgba(0,0,0,0.55)] transition duration-500 group-hover:-translate-y-[55%] group-hover:scale-105 group-hover:-rotate-3 ${big ? 'h-[85%] max-w-[55%]' : 'h-[70%] max-w-[50%]'}`} />
        )}
        <span className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white/80 transition group-hover:bg-white group-hover:text-ink">
          <ArrowRight className="h-4 w-4" />
        </span>
        <div className="relative p-4 sm:p-5">
          <div className={`font-bold ${big ? 'text-2xl' : 'text-base'}`}>{L.cats[type]}</div>
          {c?.min > 0 && <div className="mt-1 text-xs text-muted">{L.from} {formatPrice(c.min)}</div>}
        </div>
      </Link>
    );
  };

  return (
    <>
      {/* HERO */}
      <section className="container-site grid items-center gap-10 py-10 lg:min-h-[640px] lg:grid-cols-[1.05fr_1fr] lg:py-16">
        <Reveal stagger y={22}>
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-panel/70 px-3 py-1.5 text-xs text-white/80">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              {L.pill}
            </span>
          </div>
          <h2 className="mt-6 text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
            <span className="bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-transparent">{L.h1a}</span>
            <br />
            {L.h1b}
          </h2>
          <p className="mt-5 text-xl text-white/85 sm:text-2xl">{L.sub}</p>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-muted sm:text-lg">{L.desc}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/skinlar" className={`btn-primary group px-7 py-3.5 ${cta ? 'home-cta-pulse' : ''}`}>
              {L.open} <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
            <Link href="/sotish" className="btn-ghost px-7 py-3.5">{L.sell}</Link>
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-2.5 text-sm text-muted">
            <span>{L.payWith}</span>
            <Pill>Click</Pill>
            <Pill>Payme</Pill>
          </div>
        </Reveal>

        {/* telefonda: skinlar gorizontal avtomatik aylanadi (teginganda to'xtaydi) */}
        {hero.length > 0 && (
          <div className={`home-marquee -mx-5 overflow-hidden pb-2 lg:hidden ${ready ? 'hatch-go' : 'hatch-wait'}`} style={{ '--hb': `${baseDelay}s` }}>
            <div className="home-marquee-track flex w-max gap-3 pl-3">
              {[0, 1].flatMap((k) =>
                hero.map((p, ri) => {
                  const r = rarityInfo(p);
                  return (
                    <Link
                      key={`${p.id}-${k}`}
                      href={`/mahsulot/${p.id}`}
                      tabIndex={k ? -1 : 0}
                      className="relative block w-40 flex-none"
                      style={{ '--hd': `${Math.min(ri, 5) * 0.14}s` }}
                    >
                      <Egg color={r.color} />
                      <div className="home-hatch-card overflow-hidden rounded-2xl border border-line bg-panel/90">
                      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-24" style={glow(r.color)} />
                      <div className="relative grid h-24 place-items-center px-2 pt-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.image} alt={k ? '' : p.name} className="max-h-full max-w-full object-contain" />
                      </div>
                      <div className="h-[2px]" style={{ background: r.color }} />
                      <div className="px-3 pb-2.5 pt-2">
                        <div className="truncate text-[11px] text-muted">{String(p.name).split(' | ')[0]}</div>
                        <div className="truncate text-sm font-semibold">{String(p.name).split(' | ').slice(1).join(' | ')}</div>
                        <div className="text-sm font-bold">{formatPrice(p.price)}</div>
                      </div>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* aylanib turuvchi skinlar (faqat katta ekranda): ustunlar navbat bilan tepaga / pastga siljiydi, sichqoncha borganda to'xtaydi */}
        <div className={`home-hero-vis relative hidden h-[560px] lg:block ${ready ? 'hatch-go' : 'hatch-wait'}`} style={{ '--hb': `${baseDelay}s` }}>
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/[0.07] blur-[100px]" />
          <div
            className="absolute inset-0 grid grid-cols-3 gap-4 overflow-hidden"
            style={{
              transform: 'perspective(1400px) rotateY(-16deg) rotateX(6deg) rotateZ(2deg)',
              maskImage: 'linear-gradient(to bottom, transparent 0%, #000 12%, #000 88%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 12%, #000 88%, transparent 100%)',
            }}
          >
            {cols.map((col, ci) => (
              <div key={ci} className="relative">
                <div
                  className={`home-col ${ci === 1 ? 'home-col-down' : 'home-col-up'}`}
                  style={{ animationDuration: `${[32, 38, 35][ci]}s` }}
                >
                  {[0, 1].flatMap((k) =>
                    col.map((p, ri) => {
                      const r = rarityInfo(p);
                      return (
                        <Link
                          key={`${p.id}-${k}`}
                          href={`/mahsulot/${p.id}`}
                          tabIndex={k ? -1 : 0}
                          className="group relative mb-4 block"
                          style={{ '--hd': `${(ri * 3 + ci) * 0.16}s` }}
                          onMouseMove={(e) => tiltMove(e)}
                          onMouseLeave={tiltLeave}
                        >
                          <Egg color={r.color} />
                          <div className="home-hatch-card overflow-hidden rounded-2xl border border-line bg-panel/90 transition hover:border-white/30">
                          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-28" style={glow(r.color)} />
                          <div className="relative grid h-28 place-items-center px-2 pt-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={p.image} alt={k ? '' : p.name} className="max-h-full max-w-full object-contain transition duration-300 group-hover:-translate-y-1 group-hover:scale-110 group-hover:-rotate-3" />
                          </div>
                          <div className="h-[2px]" style={{ background: r.color }} />
                          <div className="px-3 pb-2.5 pt-2">
                            <div className="truncate text-[11px] text-muted">{String(p.name).split(' | ')[0]}</div>
                            <div className="truncate text-sm font-semibold">{String(p.name).split(' | ').slice(1).join(' | ')}</div>
                            <div className="text-sm font-bold">{formatPrice(p.price)}</div>
                          </div>
                          <HoverInfo p={p} pcs={L.pcs} />
                          </div>
                        </Link>
                      );
                    })
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* STATISTIKA */}
      <section className="container-site">
        <Reveal y={24}>
        <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-panel/70 lg:grid-cols-4">
          {[
            [<CountUp key="a" value={Math.floor(total / 1000) * 1000} suffix="+" />, L.s1],
            [<CountUp key="b" value={2} />, L.s2],
            [<CountUp key="c" value={minPrice} />, L.s3],
            [<CountUp key="d" value={7} />, L.s4],
          ].map(([big, small], i) => (
            <div key={i} className="border-line p-5 sm:p-6 [&:nth-child(odd)]:border-r [&:nth-child(-n+2)]:border-b lg:[&:nth-child(-n+2)]:border-b-0 lg:border-r lg:last:border-r-0">
              <div className="text-3xl font-extrabold tracking-tight sm:text-4xl">{big}</div>
              <div className="mt-1 text-sm text-muted">{small}</div>
            </div>
          ))}
        </div>
        </Reveal>
      </section>

      {/* MASHHUR SKINLAR */}
      <section className="container-site pt-16">
        <Reveal y={24} className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="label">{L.popKicker}</span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">{L.popTitle}</h2>
          </div>
          <div className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-panel/70 p-1.5">
            {L.tabs.map((name, i) => (
              <button
                key={name}
                onClick={() => setTab(i)}
                className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium transition ${tab === i ? 'bg-white/10 text-white' : 'text-muted hover:text-white'}`}
              >
                {name}
              </button>
            ))}
          </div>
        </Reveal>

        <div ref={popRef} className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {popular === null
            ? Array.from({ length: 12 }).map((_, i) => <div key={i} className="h-[13.5rem] home-shimmer rounded-2xl border border-line" />)
            : popular.map((p, i) => <Skin key={`${tab}-${p.id}`} p={p} pcs={L.pcs} i={i} />)}
        </div>
      </section>

      {/* KATEGORIYALAR */}
      <section className="container-site py-16">
        <Reveal y={24} className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="label">{L.catKicker}</span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">{L.catTitle}</h2>
          </div>
          <Link href="/skinlar" className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/85 hover:text-white">
            {L.all} <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>
        <Reveal y={28} className="mt-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <Cat type="knife" big />
            <Cat type="gloves" big />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Cat type="rifle" />
            <Cat type="pistol" />
            <Cat type="smg" />
            <Cat type="heavy" />
          </div>
        </Reveal>
      </section>
    </>
  );
}
