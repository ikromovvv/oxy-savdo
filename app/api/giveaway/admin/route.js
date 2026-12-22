import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/adminAuth';
import { channelInfo, drawWinners, giveawayEnabled, postLimit, publishGiveaway, sendPrize, testDraw } from '@/lib/giveawayBot';
import { getEntry, isEligible, listEntries, listWinners, resetEntries } from '@/lib/giveawayStore';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const publicEntry = (e) => ({
  tgId: e.tgId,
  tgUsername: e.tgUsername,
  tgName: e.tgName,
  steamid: e.steamid,
  steamName: e.steamName,
  subscribed: e.subscribed,
  eligible: isEligible(e),
});

// GET — holat, ishtirokchilar va g'oliblar (faqat admin)
export async function GET() {
  if (!isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const entries = await listEntries();
  const byId = new Map(entries.map((e) => [e.tgId, e]));
  return NextResponse.json({
    configured: giveawayEnabled(),
    channel: channelInfo(),
    limits: { photo: postLimit(true), text: postLimit(false) },
    started: entries.length,
    eligible: entries.filter(isEligible).length,
    // ishtirokchilar birinchi
    entries: [...entries].sort((a, b) => isEligible(b) - isEligible(a)).slice(0, 500).map(publicEntry),
    winners: (await listWinners()).map((w) => ({ ...w, tgUsername: byId.get(w.tgId)?.tgUsername || null, tgName: byId.get(w.tgId)?.tgName || null, steamName: byId.get(w.tgId)?.steamName || null })),
  });
}

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// POST multipart { text, photo? }                      — kanalga rozigrish posti
// POST json { action: 'draw', count }                   — g'olib(lar)ni tanlash va e'lon qilish
// POST json { action: 'prize', tgId, skin }             — bitta ishtirokchiga yutuq xabari
// POST json { action: 'reset' }                         — yangi rozigrish (ishtirok nolga tushadi)
export async function POST(req) {
  if (!isAdmin()) return bad('unauthorized', 401);
  if (!giveawayEnabled()) return bad('giveaway_not_configured', 503);
  try {
    if ((req.headers.get('content-type') || '').startsWith('multipart/form-data')) {
      const form = await req.formData();
      const text = String(form.get('text') || '').trim();
      const file = form.get('photo');
      const photo = file && typeof file !== 'string' && file.size ? file : null;
      if (photo && (!/^image\/(jpeg|png|webp)$/.test(photo.type) || photo.size > 4 * 1024 * 1024)) return bad('bad_photo');
      if (!text || text.length > postLimit(Boolean(photo))) return bad('bad_text');
      return NextResponse.json({ ok: true, messageId: await publishGiveaway({ text, photo }) });
    }
    const body = await req.json().catch(() => ({}));
    if (body.action === 'draw') {
      const r = await drawWinners(body.count);
      if (!r.winners.length) return bad('no_eligible', 409);
      return NextResponse.json({ ok: true, winners: r.winners.map(publicEntry), pool: r.pool, announced: r.announced });
    }
    if (body.action === 'test') {
      const r = await testDraw(body.username);
      if (!r) return bad('test_not_found', 404);
      return NextResponse.json({ ok: true, test: true, winner: publicEntry(r.entry), sent: r.sent });
    }
    if (body.action === 'prize') {
      const skin = String(body.skin || '').trim().slice(0, 200);
      const entry = skin ? await getEntry(Number(body.tgId)) : null;
      if (!entry) return bad('not_found', 404);
      await sendPrize(entry, skin);
      return NextResponse.json({ ok: true });
    }
    if (body.action === 'reset') return NextResponse.json({ ok: true, cleared: await resetEntries() });
    return bad('bad_action');
  } catch (e) {
    console.error('[giveaway/admin]', e?.message || e);
    // Telegram xatosi adminga ko'rsatiladi (masalan bot kanalda huquqsiz)
    return NextResponse.json({ error: e?.message || 'failed' }, { status: 502 });
  }
}
