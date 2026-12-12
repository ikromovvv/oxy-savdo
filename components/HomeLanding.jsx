'use client';

// Bosh sahifa (landing): hero + qalqib turuvchi skinlar, statistika, mashhur skinlar (tablar), kategoriyalar.
// Barcha ma'lumot /api/skins dan (CDN keshlangan) olinadi.

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useStore } from './StoreProvider';
import Reveal from './Reveal';
import { ArrowRight } from './icons';
import { formatPrice } from '@/lib/products';
import { rarityInfo, wearInfo } from '@/lib/skinMeta';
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

async function getSkins(query, limit) {
  const r = await fetch(`/api/skins?availability=unlocked&limit=${limit}&${query}`);
  const d = await r.json();
  return { total: d.total || 0, items: Array.isArray(d.items) ? d.items : [] };
}

function Skin({ p, pcs }) {
  const r = rarityInfo(p);
  const w = wearInfo(p.wear);
  const parts = String(p.name || '').split(' | ');
  const weapon = parts.length > 1 ? parts[0] : '';
  const name = parts.length > 1 ? parts.slice(1).join(' | ') : p.name;
  return (
    <Link
      href={`/mahsulot/${p.id}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-panel transition duration-300 hover:-translate-y-0.5 hover:border-white/25 hover:shadow-[0_12px_40px_rgba(0,0,0,0.45)]"
    >
      <div className="relative px-3 pt-2.5">
        {w && <span className={`text-[11px] font-bold ${WEAR_COLOR[w.key] || 'text-white/60'}`}>{w.key}</span>}
        <div className="grid h-24 place-items-center sm:h-28">
          {p.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.image} alt={p.name} loading="lazy" className="max-h-full max-w-full object-contain transition duration-300 group-hover:scale-105" />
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
    </Link>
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

  // hero skinlari (qimmat, chiroyli) + umumiy son + eng arzon narx
  useEffect(() => {
    let alive = true;
    getSkins('sort=price_desc', 60)
      .then(({ total: t, items }) => {
        if (!alive) return;
        setTotal(t);
        // turli turdan aralashtirib 9 tasini olamiz
        const seen = {};
        const picked = [];
        for (const s of items) {
          seen[s.weaponType] = (seen[s.weaponType] || 0) + 1;
          if (seen[s.weaponType] <= 2 && s.image) picked.push(s);
          if (picked.length >= 9) break;
        }
        setHero(picked);
      })
      .catch(() => {});
    getSkins('sort=price_asc', 1)
      .then(({ items }) => alive && items[0] && setMinPrice(items[0].price))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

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

  const cols = useMemo(() => [hero.slice(0, 3), hero.slice(3, 6), hero.slice(6, 9)], [hero]);

  const Cat = ({ type, big }) => {
    const c = cats[type];
    return (
      <Link
        href={`/skinlar?type=${type}`}
        className={`group relative flex flex-col justify-end overflow-hidden rounded-2xl border border-line bg-panel transition hover:border-white/25 ${big ? 'min-h-[200px] sm:min-h-[240px]' : 'min-h-[130px]'}`}
      >
        {c?.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.image} alt="" loading="lazy" className={`pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 object-contain opacity-95 transition duration-300 group-hover:scale-105 ${big ? 'h-[85%] max-w-[55%]' : 'h-[70%] max-w-[50%]'}`} />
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
        <Reveal>
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-panel/70 px-3 py-1.5 text-xs text-white/80">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            {L.pill}
          </span>
          <h2 className="mt-6 text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
            <span className="bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-transparent">{L.h1a}</span>
            <br />
            {L.h1b}
          </h2>
          <p className="mt-5 text-xl text-white/85 sm:text-2xl">{L.sub}</p>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-muted sm:text-lg">{L.desc}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/skinlar" className="btn-primary px-7 py-3.5">
              {L.open} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/sotish" className="btn-ghost px-7 py-3.5">{L.sell}</Link>
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-2.5 text-sm text-muted">
            <span>{L.payWith}</span>
            <Pill>Click</Pill>
            <Pill>Payme</Pill>
          </div>
        </Reveal>

        {/* qalqib turuvchi skinlar (faqat katta ekranda) */}
        <div className="relative hidden h-[560px] lg:block" aria-hidden>
          <div
            className="absolute inset-0 grid grid-cols-3 gap-4"
            style={{
              transform: 'perspective(1400px) rotateY(-16deg) rotateX(6deg) rotateZ(2deg)',
              maskImage: 'linear-gradient(to bottom, transparent 0%, #000 14%, #000 78%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 14%, #000 78%, transparent 100%)',
            }}
          >
            {cols.map((col, ci) => (
              <div key={ci} className="flex flex-col gap-4" style={{ transform: `translateY(${[0, 56, -24][ci]}px)` }}>
                {col.map((p) => {
                  const r = rarityInfo(p);
                  return (
                    <div key={p.id} className="overflow-hidden rounded-2xl border border-line bg-panel/90">
                      <div className="grid h-28 place-items-center px-2 pt-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.image} alt="" className="max-h-full max-w-full object-contain" />
                      </div>
                      <div className="h-[2px]" style={{ background: r.color }} />
                      <div className="px-3 pb-2.5 pt-2">
                        <div className="truncate text-[11px] text-muted">{String(p.name).split(' | ')[0]}</div>
                        <div className="truncate text-sm font-semibold">{String(p.name).split(' | ').slice(1).join(' | ')}</div>
                        <div className="text-sm font-bold">{formatPrice(p.price)}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* STATISTIKA */}
      <section className="container-site">
        <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-panel/70 lg:grid-cols-4">
          {[
            [total > 0 ? `${num(Math.floor(total / 1000) * 1000)}+` : '—', L.s1],
            ['2', L.s2],
            [minPrice > 0 ? num(minPrice) : '—', L.s3],
            ['7', L.s4],
          ].map(([big, small], i) => (
            <div key={i} className="border-line p-5 sm:p-6 [&:nth-child(odd)]:border-r [&:nth-child(-n+2)]:border-b lg:[&:nth-child(-n+2)]:border-b-0 lg:border-r lg:last:border-r-0">
              <div className="text-3xl font-extrabold tracking-tight sm:text-4xl">{big}</div>
              <div className="mt-1 text-sm text-muted">{small}</div>
            </div>
          ))}
        </div>
      </section>

      {/* MASHHUR SKINLAR */}
      <section className="container-site pt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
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
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {popular === null
            ? Array.from({ length: 12 }).map((_, i) => <div key={i} className="h-[13.5rem] animate-pulse rounded-2xl border border-line bg-white/[0.04]" />)
            : popular.map((p) => <Skin key={p.id} p={p} pcs={L.pcs} />)}
        </div>
      </section>

      {/* KATEGORIYALAR */}
      <section className="container-site py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="label">{L.catKicker}</span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">{L.catTitle}</h2>
          </div>
          <Link href="/skinlar" className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/85 hover:text-white">
            {L.all} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Cat type="knife" big />
          <Cat type="gloves" big />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Cat type="rifle" />
          <Cat type="pistol" />
          <Cat type="smg" />
          <Cat type="heavy" />
        </div>
      </section>
    </>
  );
}
