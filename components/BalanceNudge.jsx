'use client';

// "Pulingizga mos skin" bildirishnomasi: kirgan mijozda balans bo'lsa, shu summaga yetadigan
// eng yaxshi skin ko'rsatiladi. Har sessiyada bir marta.

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useStore } from './StoreProvider';
import { formatPrice } from '@/lib/products';
import { X } from './icons';

const TXT = {
  uz: ['Pulingizga mos skin bor', (b) => `Balansingizda ${b} bor — shu summaga yangi skin olsa bo'ladi.`, "Skinlarni ko'rish"],
  ru: ['Есть скин по вашему балансу', (b) => `На балансе ${b} — хватит на новый скин.`, 'Посмотреть скины'],
  en: ['A skin fits your balance', (b) => `You have ${b} — enough for a new skin.`, 'View skins'],
  es: ['Hay una skin para tu saldo', (b) => `Tienes ${b}: suficiente para una skin nueva.`, 'Ver skins'],
  kk: ['Балансыңызға лайық скин бар', (b) => `Балансыңызда ${b} бар — жаңа скинге жетеді.`, 'Скиндерді көру'],
  tr: ['Bakiyene uygun bir skin var', (b) => `Bakiyende ${b} var — yeni bir skin için yeterli.`, 'Skinleri gör'],
  zh: ['有适合您余额的饰品', (b) => `您的余额为 ${b}，足够购买新饰品。`, '查看饰品'],
};
const KEY = 'oxy:nudge-shown';

export default function BalanceNudge() {
  const { user, balance, lang } = useStore();
  const [skin, setSkin] = useState(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!user?.steamid || !(balance > 0)) return undefined;
    if (sessionStorage.getItem(KEY)) return undefined;
    let off = false;
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(`/api/skins?availability=now&priceTo=${Math.floor(balance)}&sort=price_desc&limit=1`);
        const d = await r.json();
        const s = d.items?.[0];
        if (off || !s) return;
        sessionStorage.setItem(KEY, '1');
        setSkin(s);
        setShow(true);
      } catch {}
    }, 4000);
    return () => {
      off = true;
      clearTimeout(timer);
    };
  }, [user, balance]);

  if (!show || !skin) return null;
  const [title, body, cta] = TXT[lang] || TXT.en;

  return (
    <div role="status" className="nudge-in fixed bottom-24 right-4 z-40 flex w-[min(92vw,380px)] gap-3 rounded-2xl border border-line bg-ink p-4 shadow-[0_18px_50px_rgba(0,0,0,0.65)]">
      <span className="grid h-16 w-16 flex-none place-items-center rounded-full border-2 border-accent/50 bg-white/[0.05]">
        {skin.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={skin.image} alt="" className="h-12 w-14 object-contain" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="pr-6 text-sm font-bold">{title}</div>
        <p className="mt-1 text-xs leading-relaxed text-muted">{body(formatPrice(balance))}</p>
        <Link href={`/mahsulot/${skin.id}`} onClick={() => setShow(false)} className="mt-2 block truncate text-xs font-semibold text-accent hover:underline">
          {skin.name} · {formatPrice(skin.price)}
        </Link>
        <Link href="/skinlar" onClick={() => setShow(false)} className="mt-1 inline-block text-xs text-white/70 hover:text-white">
          {cta} →
        </Link>
      </div>
      <button aria-label="close" onClick={() => setShow(false)} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-white/5 hover:text-white">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
