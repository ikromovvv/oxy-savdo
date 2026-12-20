'use client';

// Yangi versiya deploy qilinganda pastda xabar chiqaradi; tugma sahifani yangilaydi
import { useEffect, useState } from 'react';
import { useStore } from './StoreProvider';

const BUILD = process.env.NEXT_PUBLIC_BUILD_ID;
const TXT = {
  uz: ['Saytning yangi versiyasi chiqdi', 'Yangilash'],
  ru: ['Вышла новая версия сайта', 'Обновить'],
  en: ['A new version of the site is available', 'Refresh'],
};

export default function UpdateNotice() {
  const { lang } = useStore();
  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (stale) return undefined;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      fetch('/api/version', { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => d.id && d.id !== BUILD && setStale(true))
        .catch(() => {});
    };
    const t = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    check();
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', check);
    };
  }, [stale]);

  if (!stale) return null;
  const [text, action] = TXT[lang] || TXT.en;
  return (
    <div role="status" className="nudge-in fixed bottom-4 left-1/2 z-[70] flex w-[min(94vw,420px)] -ml-[min(47vw,210px)] items-center gap-3 rounded-2xl border border-emerald-400/40 bg-[#141416] p-3 pl-4 shadow-[0_18px_50px_rgba(0,0,0,0.7)]">
      <span className="h-2 w-2 flex-none animate-pulse rounded-full bg-emerald-400" />
      <span className="min-w-0 flex-1 text-sm font-semibold">{text}</span>
      <button type="button" onClick={() => window.location.reload()} className="flex-none rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-ink">{action}</button>
    </div>
  );
}
