'use client';

// Sharh yozish formasi (bosh sahifa va yakunlangan savdo sahifasida)
import { useEffect, useState } from 'react';
import { useStore } from './StoreProvider';

export const REVIEW_TXT = {
  uz: ['SHARHLAR', 'Mijozlar fikri', "Hali sharh yo'q — birinchi bo'lib yozing.", 'Fikringizni yozing…', 'Yuborish', 'Rahmat! Sharhingiz saytda chiqdi.', 'Sharh yozish uchun Steam orqali kiring', "Yuborib bo'lmadi, keyinroq urinib ko'ring"],
  ru: ['ОТЗЫВЫ', 'Отзывы клиентов', 'Пока нет отзывов — будьте первым.', 'Напишите отзыв…', 'Отправить', 'Спасибо! Ваш отзыв опубликован.', 'Войдите через Steam, чтобы оставить отзыв', 'Не удалось отправить, попробуйте позже'],
  en: ['REVIEWS', 'What buyers say', 'No reviews yet — be the first.', 'Write your review…', 'Send', 'Thanks! Your review is published.', 'Sign in with Steam to leave a review', 'Could not send, try again later'],
};
const SENT = 'oxy:review';

// null — hali noma'lum. live — shu sahifada yozilgan zahoti yangilanadi
export function useReviewed(live = false) {
  const { user } = useStore();
  const [mine, setMine] = useState(null);
  useEffect(() => {
    if (!user) return undefined;
    const load = () =>
      fetch('/api/reviews', { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => setMine(Boolean(d.mine)))
        .catch(() => {});
    load();
    if (!live) return undefined;
    window.addEventListener(SENT, load);
    return () => window.removeEventListener(SENT, load);
  }, [user, live]);
  return mine;
}

export default function ReviewForm({ next = '/' }) {
  const { user, lang } = useStore();
  const L = REVIEW_TXT[lang] || REVIEW_TXT.en;
  const [stars, setStars] = useState(5);
  const [text, setText] = useState('');
  const [state, setState] = useState('');

  async function send(e) {
    e.preventDefault();
    setState('sending');
    const r = await fetch('/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stars, text }) }).catch(() => null);
    setState(r?.ok ? 'ok' : 'err');
    if (r?.ok) window.dispatchEvent(new Event(SENT));
  }

  return (
    <>
        {!user ? (
          <a href={`/api/auth/steam/login?next=${encodeURIComponent(next)}`} className="btn-ghost">{L[6]}</a>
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
    </>
  );
}
