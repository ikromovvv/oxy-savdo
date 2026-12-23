import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/adminAuth';
import { channelInfo, drawWinners, giveawayEnabled, postFits, publishGiveaway, sendPreview, sendPrize, statusText } from '@/lib/giveawayBot';
import { composePost } from '@/lib/rafflePost';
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
    // botning /start javobi — ko'rinish uchun
    samples: { before: statusText({ subscribed: true }), after: statusText({ subscribed: true, steamid: '1', joined: true }) },
    started: entries.length,
    eligible: entries.filter(isEligible).length,
    // ishtirokchilar birinchi
    entries: [...entries].sort((a, b) => isEligible(b) - isEligible(a)).slice(0, 500).map(publicEntry),
    winners: (await listWinners()).map((w) => ({ ...w, tgUsername: byId.get(w.tgId)?.tgUsername || null, tgName: byId.get(w.tgId)?.tgName || null, steamName: byId.get(w.tgId)?.steamName || null })),
  });
}

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// POST multipart { post (JSON), photo?, test? }         — kanalga post; test=1 bo'lsa faqat egaga namuna (kind: post|bot|result|prize)
// POST json { action: 'draw', count }                   — g'olib(lar)ni tanlash va e'lon qilish
// POST json { action: 'prize', tgId, skin }             — bitta ishtirokchiga yutuq xabari
// POST json { action: 'reset' }                         — yangi rozigrish (ishtirok nolga tushadi)
export async function POST(req) {
  if (!isAdmin()) return bad('unauthorized', 401);
  if (!giveawayEnabled()) return bad('giveaway_not_configured', 503);
  try {
    if ((req.headers.get('content-type') || '').startsWith('multipart/form-data')) {
      const form = await req.formData();
      let post;
      try {
        post = JSON.parse(String(form.get('post') || ''));
      } catch {
        return bad('bad_text');
      }
      const file = form.get('photo');
      const photo = file && typeof file !== 'string' && file.size ? file : null;
      if (photo && (!/^image\/(jpeg|png|webp)$/.test(photo.type) || photo.size > 4 * 1024 * 1024)) return bad('bad_photo');
      const str = (v, n) => String(v || '').slice(0, n);
      const data = {
        title: str(post?.title, 100),
        intro: str(post?.intro, 600),
        rows: (Array.isArray(post?.rows) ? post.rows : []).slice(0, 10).map((r) => [str(r?.[0], 24), str(r?.[1], 80)]),
        start: str(post?.start, 20),
        end: str(post?.end, 20),
        footer: str(post?.footer, 200),
      };
      const html = composePost(data);
      const test = Boolean(form.get('test'));
      const kind = test ? String(form.get('kind') || 'post') : 'post';
      if (kind === 'post' && (!data.title.trim() || !postFits(html, Boolean(photo)))) return bad('bad_text');
      if (test) {
        return (await sendPreview({ kind, html, photo, skin: data.rows[0]?.[1] })) ? NextResponse.json({ ok: true }) : bad('no_owner', 404);
      }
      return NextResponse.json({ ok: true, messageId: await publishGiveaway({ html, photo }) });
    }
    const body = await req.json().catch(() => ({}));
    if (body.action === 'draw') {
      const r = await drawWinners(body.count);
      if (!r.winners.length) return bad('no_eligible', 409);
      return NextResponse.json({ ok: true, winners: r.winners.map(publicEntry), pool: r.pool, announced: r.announced });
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
