'use client';

// Balans bildirishnomasi (FACEIT uslubida): 2 kunda ko'pi bilan 3 marta, oralig'i kamida 6 soat.

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useStore } from './StoreProvider';
import { formatPrice } from '@/lib/products';
import { X } from './icons';

const TXT = {
  uz: ['Pulingizga mos skin tanlang', (b) => `Balansingizda ${b} bor — yangi skinga yetadi! Bozorga kiring va hoziroq tanlang.`],
  ru: ['Выберите скин по балансу', (b) => `У вас есть ${b} — хватит на новый скин! Загляните в магазин.`],
  en: ['Pick a skin for your balance', (b) => `You have ${b} — enough for a new skin! Visit the market.`],
  es: ['Elige una skin para tu saldo', (b) => `Tienes ${b}: ¡suficiente para una skin nueva!`],
  kk: ['Балансыңызға скин таңдаңыз', (b) => `Балансыңызда ${b} бар — жаңа скинге жетеді!`],
  tr: ['Bakiyene göre skin seç', (b) => `Bakiyende ${b} var — yeni bir skin için yeterli!`],
  zh: ['按余额挑选饰品', (b) => `您有 ${b}，足够购买新饰品！`],
};
const KEY = 'oxy:nudge-times';
const WINDOW = 48 * 3600 * 1000;
const GAP = 6 * 3600 * 1000;

const recent = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]').filter((t) => Date.now() - t < WINDOW);
  } catch {
    return [];
  }
};

export default function BalanceNudge() {
  const pathname = usePathname();
  const { user, balance, lang } = useStore();
  const [skin, setSkin] = useState(null);
  const [show, setShow] = useState(false);
  const hidden = /^\/(admin|savdo|rozigrish\/app)/.test(pathname || '');

  useEffect(() => {
    if (!user?.steamid || !(balance > 0) || hidden) return undefined;
    const times = recent();
    if (times.length >= 3 || Date.now() - (times[times.length - 1] || 0) < GAP) return undefined;
    let off = false;
    const timer = setTimeout(async () => {
      let s = null;
      try {
        const r = await fetch(`/api/skins?availability=now&priceTo=${Math.floor(balance)}&sort=price_desc&limit=1`);
        s = (await r.json()).items?.[0] || null;
      } catch {}
      if (off || !s) return;
      try {
        localStorage.setItem(KEY, JSON.stringify([...recent(), Date.now()]));
      } catch {}
      setSkin(s);
      setShow(true);
    }, 4000);
    return () => {
      off = true;
      clearTimeout(timer);
    };
  }, [user, balance, hidden]);

  if (!show || !skin || hidden) return null;
  const [title, body] = TXT[lang] || TXT.en;

  return (
    <div role="status" className="nudge-in fixed right-3 top-20 z-40 flex w-[min(94vw,440px)] items-center gap-4 rounded-2xl border border-line bg-[#141416] p-4 shadow-[0_18px_50px_rgba(0,0,0,0.65)]">
      <Link href={`/mahsulot/${skin.id}`} onClick={() => setShow(false)} className="grid h-16 w-16 flex-none place-items-center rounded-full border-[3px] border-rose-600 bg-white/[0.06] shadow-[0_0_18px_rgba(225,29,72,0.35)]" aria-label={skin.name}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {skin.image && <img src={skin.image} alt="" className="h-11 w-12 object-contain" />}
      </Link>
      <Link href="/skinlar" onClick={() => setShow(false)} className="min-w-0 flex-1 pr-6">
        <div className="text-sm font-bold">{title}</div>
        <p className="mt-1 text-xs leading-relaxed text-muted">{body(formatPrice(balance))}</p>
      </Link>
      <button aria-label="close" onClick={() => setShow(false)} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-white/5 hover:text-white">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
