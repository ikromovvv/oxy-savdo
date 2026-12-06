import { cookies } from 'next/headers';
import { verifySessionToken, SESSION_COOKIE } from '@/lib/session';
import { isAdmin } from '@/lib/adminAuth';
import { loadImage } from '@/lib/chatStore';

export const dynamic = 'force-dynamic';

// GET /api/chat/img/<id> — chatdagi rasm. Faqat egasi (suhbat egasi) yoki to'liq admin ko'ra oladi.
export async function GET(_req, { params }) {
  const rec = await loadImage(params.id);
  if (!rec) return new Response('not found', { status: 404 });

  const s = verifySessionToken(cookies().get(SESSION_COOKIE)?.value);
  const owner = s?.steamid && String(s.steamid) === rec.steamid;
  if (!owner && !isAdmin()) return new Response('forbidden', { status: 403 });

  return new Response(rec.buf, {
    headers: {
      'Content-Type': 'image/jpeg',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; img-src 'self' data:",
      'Cache-Control': 'private, max-age=86400',
    },
  });
}
