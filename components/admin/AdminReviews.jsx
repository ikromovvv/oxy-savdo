'use client';

import { useEffect, useState } from 'react';
import { ask } from '@/lib/dialog';

export default function AdminReviews() {
  const [list, setList] = useState(null);

  const load = (body) =>
    fetch('/api/admin/reviews', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => d.reviews && setList(d.reviews))
      .catch(() => {});

  useEffect(() => {
    load();
  }, []);

  if (!list) return <p className="text-sm text-muted">Yuklanmoqda…</p>;
  if (!list.length) return <p className="text-sm text-muted">Hali sharh yo'q.</p>;
  return (
    <div className="space-y-3">
      {list.map((r) => (
        <div key={r.id} className="card p-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <b>{r.name}</b>
            <span className="text-amber-400">{'★'.repeat(r.stars)}</span>
            <span className={`rounded px-1.5 text-[10px] font-semibold ${r.approved ? 'bg-emerald-400/15 text-emerald-300' : 'bg-amber-400/15 text-amber-300'}`}>{r.approved ? 'saytda' : 'kutmoqda'}</span>
          </div>
          <p className="mt-2 break-words text-sm text-white/80">{r.text}</p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => load({ id: r.id, action: r.approved ? 'hide' : 'approve' })} className="btn-primary text-xs">{r.approved ? 'Yashirish' : 'Tasdiqlash'}</button>
            <button onClick={async () => (await ask("Sharh butunlay o'chirilsinmi?", { ok: "O'chirish", danger: true })) && load({ id: r.id, action: 'delete' })} className="btn-ghost text-xs">O'chirish</button>
          </div>
        </div>
      ))}
    </div>
  );
}
