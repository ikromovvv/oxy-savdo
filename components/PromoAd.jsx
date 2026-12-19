'use client';

// Burchakdagi e'lon (Telegram kanal). Matn/rasm/video admin paneldan. Yopilsa 1 kun ko'rinmaydi.

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { site } from '@/lib/site';

const KEY = 'oxy:ad-closed';
const DEFAULT = { enabled: true, title: 'OXY SAVDO Telegram kanali', text: "Yangi skinlar, narxlar va rozigrishlar — kanalga qo'shiling.", href: site.telegram, image: '', video: '' };

export default function PromoAd() {
  const pathname = usePathname();
  const [ad, setAd] = useState(null);
  const hidden = /^\/(admin|savdo|rozigrish)/.test(pathname || '');

  useEffect(() => {
    if (Date.now() - Number(localStorage.getItem(KEY) || 0) < 86400000) return undefined;
    let off = false;
    const timer = setTimeout(() => {
      fetch('/api/content?key=ad')
        .then((r) => r.json())
        .then((d) => {
          const a = d.data || DEFAULT;
          if (!off && a.enabled) setAd({ ...a, href: a.href || DEFAULT.href });
        })
        .catch(() => {});
    }, 12000);
    return () => {
      off = true;
      clearTimeout(timer);
    };
  }, []);

  if (!ad || hidden) return null;
  const close = () => {
    try {
      localStorage.setItem(KEY, String(Date.now()));
    } catch {}
    setAd(null);
  };

  return (
    <aside className="promo-in fixed bottom-20 left-3 z-40 w-[min(66vw,300px)] overflow-hidden rounded-xl border border-line bg-[#141416] shadow-[0_18px_50px_rgba(0,0,0,0.65)] sm:bottom-6 sm:left-6">
      <div className="flex items-center justify-between gap-2 bg-black/60 px-3 py-1.5 text-[11px]">
        <span className="text-muted">Reklama</span>
        <button onClick={close} className="font-bold uppercase text-lime-300 hover:underline">Reklamani yopish</button>
      </div>
      {ad.video ? (
        <video src={ad.video} autoPlay muted loop playsInline className="aspect-video w-full object-cover" />
      ) : ad.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ad.image} alt="" className="aspect-video w-full object-cover" />
      ) : null}
      <a href={ad.href} target="_blank" rel="noreferrer" onClick={close} className="block p-3">
        <div className="text-sm font-bold">{ad.title}</div>
        <p className="mt-1 text-xs leading-relaxed text-muted">{ad.text}</p>
        <span className="mt-2 inline-block rounded-lg bg-[#2AABEE] px-3 py-1.5 text-xs font-semibold text-white">Telegram kanalga o'tish →</span>
      </a>
    </aside>
  );
}
