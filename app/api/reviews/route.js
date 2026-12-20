import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySessionToken, SESSION_COOKIE } from '@/lib/session';
import { addReview, hasReview, publicReviews } from '@/lib/reviewStore';
import { rateLimit } from '@/lib/rateLimit';
import { notifyAdmin } from '@/lib/chatStore';

export const dynamic = 'force-dynamic';

// mine — shu foydalanuvchi allaqachon sharh yozganmi (qayta so'ralmaydi)
export async function GET() {
  const steamid = verifySessionToken(cookies().get(SESSION_COOKIE)?.value)?.steamid;
  return NextResponse.json({ reviews: await publicReviews(), mine: steamid ? await hasReview(steamid) : false });
}

export async function POST(req) {
  const s = verifySessionToken(cookies().get(SESSION_COOKIE)?.value);
  if (!s?.steamid) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await rateLimit(`review:${s.steamid}`, { limit: 3, windowSec: 3600 })).ok) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const body = await req.json().catch(() => ({}));
  const review = await addReview(s, body);
  if (!review) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  notifyAdmin(`⭐ Yangi sharh (${review.stars}/5) — ${review.name}\n${review.text}\n\nAdmin panel -> Sharhlar`, { force: true }).catch(() => {});
  return NextResponse.json({ ok: true });
}
