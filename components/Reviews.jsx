'use client';

// Bosh sahifadagi mijoz sharhlari + yozish joyi (Steam bilan kirganlar; admin tasdiqlagach ko'rinadi)
import { useEffect, useState } from 'react';
import { useStore } from './StoreProvider';
import ReviewForm, { REVIEW_TXT, useReviewed } from './ReviewForm';

const Stars = ({ n }) => <span aria-label={`${n}/5`} className="tracking-widest text-amber-400">{'★'.repeat(n)}<span className="text-white/20">{'★'.repeat(5 - n)}</span></span>;

export default function Reviews() {
  const { lang } = useStore();
  const L = REVIEW_TXT[lang] || REVIEW_TXT.en;
  const [list, setList] = useState([]);

  const reviewed = useReviewed();

  useEffect(() => {
    const load = () =>
      fetch('/api/reviews', { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => setList(d.reviews || []))
        .catch(() => {});
    load();
    window.addEventListener('oxy:review', load);
    return () => window.removeEventListener('oxy:review', load);
  }, []);

  return (
    <section className="container-site pb-16">
      <span className="label">{L[0]}</span>
      <h2 className="mt-2 text-3xl font-bold tracking-tight">{L[1]}</h2>

      {list.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{L[2]}</p>
      ) : (
        <div className="no-scrollbar mt-6 flex snap-x gap-3 overflow-x-auto">
          {list.map((r) => (
            <figure key={r.id} className="card w-72 flex-none snap-start p-5">
              <figcaption className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r.avatar ? <img src={r.avatar} alt="" className="h-9 w-9 rounded-xl" /> : <span className="h-9 w-9 rounded-xl bg-white/10" />}
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{r.name}</div>
                  <Stars n={r.stars} />
                </div>
              </figcaption>
              <blockquote className="mt-3 break-words text-sm leading-relaxed text-white/80">{r.text}</blockquote>
            </figure>
          ))}
        </div>
      )}

      {!reviewed && (
        <div className="card mt-6 max-w-xl p-5">
          <ReviewForm />
        </div>
      )}
    </section>
  );
}
