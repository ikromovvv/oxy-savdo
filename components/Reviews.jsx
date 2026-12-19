'use client';

// Bosh sahifadagi mijoz sharhlari + yozish joyi (Steam bilan kirganlar; admin tasdiqlagach ko'rinadi)
import { useEffect, useState } from 'react';
import { useStore } from './StoreProvider';

const TXT = {
  uz: ['SHARHLAR', 'Mijozlar fikri', "Hali sharh yo'q — birinchi bo'lib yozing.", 'Fikringizni yozing…', 'Yuborish', 'Rahmat! Sharh tekshirilgach saytda chiqadi.', 'Sharh yozish uchun Steam orqali kiring', "Yuborib bo'lmadi, keyinroq urinib ko'ring"],
  ru: ['ОТЗЫВЫ', 'Отзывы клиентов', 'Пока нет отзывов — будьте первым.', 'Напишите отзыв…', 'Отправить', 'Спасибо! Отзыв появится после проверки.', 'Войдите через Steam, чтобы оставить отзыв', 'Не удалось отправить, попробуйте позже'],
  en: ['REVIEWS', 'What buyers say', 'No reviews yet — be the first.', 'Write your review…', 'Send', 'Thanks! Your review appears after moderation.', 'Sign in with Steam to leave a review', 'Could not send, try again later'],
};
const Stars = ({ n }) => <span aria-label={`${n}/5`} className="tracking-widest text-amber-400">{'★'.repeat(n)}<span className="text-white/20">{'★'.repeat(5 - n)}</span></span>;

export default function Reviews() {
  const { user, lang } = useStore();
  const L = TXT[lang] || TXT.en;
  const [list, setList] = useState([]);
  const [stars, setStars] = useState(5);
  const [text, setText] = useState('');
  const [state, setState] = useState('');

  useEffect(() => {
    fetch('/api/reviews')
      .then((r) => r.json())
      .then((d) => setList(d.reviews || []))
      .catch(() => {});
  }, []);

  async function send(e) {
    e.preventDefault();
    setState('sending');
    const r = await fetch('/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stars, text }) }).catch(() => null);
    setState(r?.ok ? 'ok' : 'err');
  }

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

      <div className="card mt-6 max-w-xl p-5">
        {!user ? (
          <a href="/api/auth/steam/login?next=/" className="btn-ghost">{L[6]}</a>
        ) : state === 'ok' ? (
          <p className="text-sm text-emerald-300">{L[5]}</p>
        ) : (
          <form onSubmit={send}>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button type="button" key={n} onClick={() => setStars(n)} aria-label={`${n}/5`} className={`h-9 w-9 text-2xl ${n <= stars ? 'text-amber-400' : 'text-white/20'}`}>★</button>
              ))}
            </div>
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={400} rows={3} placeholder={L[3]} className="mt-3 w-full resize-none rounded-xl border border-line bg-white/5 px-3 py-2 text-sm outline-none focus:border-white/30" />
            {state === 'err' && <p className="mt-1 text-xs text-rose-400">{L[7]}</p>}
            <button type="submit" disabled={text.trim().length < 3 || state === 'sending'} className="btn-primary mt-3 disabled:opacity-40">{L[4]}</button>
          </form>
        )}
      </div>
    </section>
  );
}
