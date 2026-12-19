// Mijoz sharhlari: har bir Steam akkauntdan bitta. Saytda faqat admin tasdiqlaganlari ko'rinadi.
import { readDoc, writeDoc } from './jsonStore';

export const MAX_REVIEW = 400;
const all = () => readDoc('reviews', []);

export const listReviews = all;
export const publicReviews = async () =>
  (await all())
    .filter((r) => r.approved)
    .slice(0, 30)
    .map(({ id, name, avatar, stars, text, at }) => ({ id, name, avatar, stars, text, at }));

export async function addReview(user, { stars, text }) {
  const clean = String(text || '').trim().slice(0, MAX_REVIEW);
  const n = Math.round(Number(stars));
  if (clean.length < 3 || !(n >= 1 && n <= 5)) return null;
  const id = String(user.steamid);
  const review = { id, name: String(user.name || 'Steam').slice(0, 40), avatar: user.avatar || '', stars: n, text: clean, at: Date.now(), approved: false };
  await writeDoc('reviews', [review, ...(await all()).filter((r) => r.id !== id)].slice(0, 500));
  return review;
}

export async function moderateReview(id, action) {
  const list = await all();
  const next = action === 'delete' ? list.filter((r) => r.id !== id) : list.map((r) => (r.id === id ? { ...r, approved: action === 'approve' } : r));
  await writeDoc('reviews', next);
  return next;
}
