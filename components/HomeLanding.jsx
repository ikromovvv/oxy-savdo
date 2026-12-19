'use client';

// Bosh sahifa (landing): hero + qalqib turuvchi skinlar, statistika, mashhur skinlar (tablar), kategoriyalar.
// Barcha ma'lumot /api/skins dan (CDN keshlangan) olinadi.

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import Reviews from './Reviews';
import useDragSpin from '@/lib/useDragSpin';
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
    // desc: "Pichoqlar, qo'lqoplar, miltiqlar va boshqalar. Click yoki Payme bilan to'lang, xorijiy karta kerak emas.",
    desc: "Pichoqlar, qo'lqoplar, miltiqlar va boshqalar. Xorijiy karta kerak emas.",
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
    // desc: 'Ножи, перчатки, винтовки и многое другое. Оплата через Click или Payme, зарубежная карта не нужна.',
    desc: 'Ножи, перчатки, винтовки и многое другое. Зарубежная карта не нужна.',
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
    // desc: 'Knives, gloves, rifles and more. Pay with Click or Payme, no foreign card needed.',
    desc: 'Knives, gloves, rifles and more. No foreign card needed.',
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
  es: {
    pill: "Tienda de skins para jugadores de Uzbekistán",
    h1a: "Skins de CS2",
    h1b: "en Uzbekistán",
    sub: "Precios en UZS. La skin llega a Steam.",
    desc: "Cuchillos, guantes, rifles y más. No necesitas tarjeta extranjera.",
    open: "Abrir la tienda",
    sell: "Vender skins",
    payWith: "Pago:",
    s1: "skins en el catálogo",
    s2: "formas de pago en UZS",
    s3: "UZS por skin, desde",
    s4: "el sitio en 7 idiomas",
    popKicker: "EN STOCK AHORA",
    popTitle: "Skins de CS2 populares",
    tabs: ["Populares", "Cuchillos", "Guantes", "Hasta 100 000 UZS"],
    pcs: "uds",
    catKicker: "CATÁLOGO",
    catTitle: "Qué comprar en CS2",
    all: "Todo el catálogo",
    from: "desde",
    cats: {"knife": "Cuchillos", "gloves": "Guantes", "rifle": "Rifles", "pistol": "Pistolas", "smg": "SMG", "heavy": "Pesadas"},
  },
  kk: {
    pill: "Өзбекстан ойыншыларына арналған скин дүкені",
    h1a: "CS2 скиндері",
    h1b: "Өзбекстанда",
    sub: "Бағалар сумда. Скин Steam-ге келеді.",
    desc: "Пышақтар, қолғаптар, винтовкалар және басқалары. Шетелдік карта қажет емес.",
    open: "Дүкенді ашу",
    sell: "Скин сату",
    payWith: "Төлем:",
    s1: "каталогтағы скин",
    s2: "сумда төлем тәсілі",
    s3: "сумнан бастап, бір скин",
    s4: "сайт 7 тілде",
    popKicker: "ҚАЗІР САТЫЛЫМДА",
    popTitle: "Танымал CS2 скиндері",
    tabs: ["Танымал", "Пышақтар", "Қолғаптар", "100 000 сумға дейін"],
    pcs: "дана",
    catKicker: "КАТАЛОГ",
    catTitle: "CS2-де не сатып алуға болады",
    all: "Барлық каталог",
    from: "бастап",
    cats: {"knife": "Пышақтар", "gloves": "Қолғаптар", "rifle": "Винтовкалар", "pistol": "Тапаншалар", "smg": "SMG", "heavy": "Ауыр қару"},
  },
  tr: {
    pill: "Özbekistanlı oyuncular için skin mağazası",
    h1a: "CS2 skinleri",
    h1b: "Özbekistan'da",
    sub: "Fiyatlar UZS. Skin Steam'e gelir.",
    desc: "Bıçaklar, eldivenler, tüfekler ve daha fazlası. Yabancı kart gerekmez.",
    open: "Mağazayı aç",
    sell: "Skin sat",
    payWith: "Ödeme:",
    s1: "katalogdaki skin",
    s2: "UZS ile ödeme yolu",
    s3: "UZS'den başlayan skin",
    s4: "site 7 dilde",
    popKicker: "ŞU AN STOKTA",
    popTitle: "Popüler CS2 skinleri",
    tabs: ["Popüler", "Bıçaklar", "Eldivenler", "100.000 UZS altı"],
    pcs: "adet",
    catKicker: "KATALOG",
    catTitle: "CS2'de ne alınır",
    all: "Tüm katalog",
    from: "itibaren",
    cats: {"knife": "Bıçaklar", "gloves": "Eldivenler", "rifle": "Tüfekler", "pistol": "Tabancalar", "smg": "SMG", "heavy": "Ağır silahlar"},
  },
  zh: {
    pill: "面向乌兹别克斯坦玩家的饰品商店",
    h1a: "CS2 饰品",
    h1b: "在乌兹别克斯坦",
    sub: "价格以 UZS 计。饰品发送到 Steam。",
    desc: "匕首、手套、步枪等。无需外国银行卡。",
    open: "进入市场",
    sell: "出售饰品",
    payWith: "支付：",
    s1: "款饰品在目录中",
    s2: "种 UZS 支付方式",
    s3: "UZS 起一件饰品",
    s4: "网站支持 7 种语言",
    popKicker: "现货",
    popTitle: "热门 CS2 饰品",
    tabs: ["热门", "匕首", "手套", "100 000 UZS 以下"],
    pcs: "件",
    catKicker: "目录",
    catTitle: "CS2 可以买什么",
    all: "全部目录",
    from: "起",
    cats: {"knife": "匕首", "gloves": "手套", "rifle": "步枪", "pistol": "手枪", "smg": "冲锋枪", "heavy": "重型"},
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
        const k = Math.max(0, Math.min(1, (t - t0) / 1300)); // birinchi kadr t0 dan oldin bo'lishi mumkin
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

// Shar to'liq skin bilan qoplanadi: 5 ta kenglik kamari (qutblarda dumaloq qopqoq), kartalar orasida joy qolmaydi.
// O'lchamlar sahna eniga nisbatan; R = .egg-shell radiusi.
const R = 0.38;
const BAND = Math.PI / 7;
// qopqoq: eng chetki kamar tugagan kenglikda turadi
const CAP = { z: +(R * Math.sin(2.5 * BAND)).toFixed(4), d: +(2 * R * Math.cos(2.5 * BAND) * 1.08).toFixed(4) };
const GLOBE_CARDS = [-2, -1, 0, 1, 2].flatMap((b) => {
  const lat = b * BAND;
  const n = Math.max(6, Math.round((2 * Math.PI * R * Math.cos(lat)) / 0.175));
  // eni kamarning ekvatorga yaqin (eng keng) chetiga qarab olinadi — tirqish qolmaydi
  const w = 2 * R * Math.cos(Math.max(0, Math.abs(lat) - BAND / 2)) * Math.tan(Math.PI / n) * 1.04;
  const h = 2 * R * Math.tan(BAND / 2) * 1.04;
  return Array.from({ length: n }, (_, i) => ({ lat: (lat * 180) / Math.PI, lon: (360 / n) * i + (b % 2 ? 180 / n : 0), w: +w.toFixed(4), h: +h.toFixed(4) }));
});

// kartaga sig'adigan qisqa narx: 152 998 678 -> "153 mln so'm"
const shortPrice = (v) => (v < 1e6 ? formatPrice(v) : `${(v / 1e6).toFixed(v < 1e7 ? 1 : 0)} mln ${formatPrice(0).replace(/^0\s*/, '')}`);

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
    const t = setTimeout(() => setCta(true), (baseDelay + 2.7) * 1000);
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
          if (seen[s.weaponType] <= 12 && s.image) picked.push(s);
          if (picked.length >= 48) break;
        }
        setHero(picked);
        // rasmlar to'liq yuklangach "tuxumdan chiqish" animatsiyasi va intro tugashi
        const imgs = picked.slice(0, 24).map(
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

  const eggRef = useDragSpin();
  // Shar sirtidagi kartalar (skin kam bo'lsa takrorlanadi)
  const cards = useMemo(() => (hero.length ? GLOBE_CARDS.map((c, i) => ({ ...c, p: hero[i % hero.length] })) : []), [hero]);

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
          {/* Click/Payme belgilari vaqtincha o'chirilgan (qo'lda rejim)
          <div className="mt-7 flex flex-wrap items-center gap-2.5 text-sm text-muted">
            <span>{L.payWith}</span>
            <Pill>Click</Pill>
            <Pill>Payme</Pill>
          </div>
          */}
        </Reveal>

        {/* bitta tuxum -> 3D shar, ichida skinlar aylanadi */}
        <div
          className={`globe-stage ${ready ? 'hatch-go' : 'hatch-wait'}`}
          style={{ '--hb': `${baseDelay}s`, '--hd': '0s' }}
        >
          <Egg color="#ffffff" />
          <div className="globe-wrap" ref={eggRef}>
            <div className="egg-shell" aria-hidden />
            <div className="egg-scene">
              <div className="egg-rot">
                {cards.map(({ p, lat, lon, w, h }, i) => (
                  <Link
                    key={`${p.id}-${i}`}
                    href={`/mahsulot/${p.id}`}
                    aria-label={`${p.name} ${formatPrice(p.price)}`}
                    tabIndex={i < 12 ? 0 : -1}
                    draggable={false}
                    className="egg-card"
                    style={{
                      '--rc': rarityInfo(p).color,
                      width: `calc(var(--gs) * ${w})`,
                      height: `calc(var(--gs) * ${h})`,
                      margin: `calc(var(--gs) * ${-h / 2}) 0 0 calc(var(--gs) * ${-w / 2})`,
                      transform: `rotateY(${lon.toFixed(2)}deg) rotateX(${lat.toFixed(2)}deg) translateZ(calc(var(--gs) * ${R}))`,
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.image} alt="" draggable={false} />
                    <span className="egg-name">{p.name.replace(/\s*\([^)]*\)\s*$/, '').replace('StatTrak™ ', 'ST ')}</span>
                    <span className="egg-price">{shortPrice(p.price)}</span>
                  </Link>
                ))}
                {[90, -90].map((lat) => (
                  <span key={lat} aria-hidden className="globe-cap" style={{ width: `calc(var(--gs) * ${CAP.d})`, height: `calc(var(--gs) * ${CAP.d})`, margin: `calc(var(--gs) * ${-CAP.d / 2}) 0 0 calc(var(--gs) * ${-CAP.d / 2})`, transform: `rotateX(${lat}deg) translateZ(calc(var(--gs) * ${CAP.z}))` }}>
                    OXY
                  </span>
                ))}
              </div>
            </div>
            <div className="globe-shade" aria-hidden />
          </div>
        </div>
      </section>

      {/* STATISTIKA */}
      <section className="mt-10 border-y border-line bg-white/[0.025]">
        <Reveal y={24}>
          <div className="container-site grid grid-cols-1 gap-x-4 gap-y-8 py-9 text-center sm:grid-cols-3 lg:py-10">
            {[
              [<CountUp key="a" value={Math.floor(total / 1000) * 1000} suffix="+" />, L.s1],
              // [<CountUp key="b" value={2} />, L.s2],
              [<CountUp key="c" value={minPrice} />, L.s3],
              [<CountUp key="d" value={7} />, L.s4],
            ].map(([big, small], i) => (
              <div key={i}>
                <div className="text-4xl font-extrabold tracking-tight sm:text-5xl">{big}</div>
                <div className="mt-1.5 text-xs text-muted sm:text-sm">{small}</div>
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

      <Reviews />
    </>
  );
}
