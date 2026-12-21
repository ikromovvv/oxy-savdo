'use client';

import { useCallback, useEffect, useState } from 'react';
import { setDialogHost } from '@/lib/dialog';

export default function DialogHost() {
  const [queue, setQueue] = useState([]);
  const cur = queue[0];

  useEffect(() => {
    setDialogHost((d) => setQueue((q) => [...q, d]));
    return () => setDialogHost(null);
  }, []);

  const close = useCallback(
    (value) => {
      cur?.resolve(value);
      setQueue((q) => q.slice(1));
    },
    [cur]
  );

  useEffect(() => {
    if (!cur) return undefined;
    const before = document.activeElement;
    const onKey = (e) => e.key === 'Escape' && close(false);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, [cur, close]);

  if (!cur) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => close(false)}>
      <div role="alertdialog" aria-modal="true" aria-label={cur.message} onClick={(e) => e.stopPropagation()} className="dialog-in w-full max-w-sm rounded-3xl border border-line bg-panel p-5 text-white shadow-[0_24px_70px_rgba(0,0,0,0.6)]">
        <div className={`mb-3 grid h-11 w-11 place-items-center rounded-2xl ${cur.danger ? 'bg-rose-500/15 text-rose-300' : 'bg-white/10 text-white'}`}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 9v4m0 4h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
          </svg>
        </div>
        <p className="whitespace-pre-line text-sm leading-relaxed">{cur.message}</p>
        <div className="mt-5 flex gap-2">
          {cur.cancel && (
            <button type="button" autoFocus={cur.danger} onClick={() => close(false)} className="flex-1 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/5">
              {cur.cancel}
            </button>
          )}
          <button
            key={queue.length}
            type="button"
            autoFocus={!cur.danger}
            onClick={() => close(true)}
            className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold ${cur.danger ? 'bg-rose-600 text-white hover:bg-rose-500' : 'bg-white text-ink hover:bg-white/90'}`}
          >
            {cur.ok}
          </button>
        </div>
      </div>
    </div>
  );
}
