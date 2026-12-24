import { NextResponse } from 'next/server';
import { queryCatalog } from '@/lib/skinportFeed';
import { kvEnabled, kvGet, kvSet } from '@/lib/kv';
import { limitOr429 } from '@/lib/rateLimit';
import { readMusic } from '@/lib/musicMedia';
import { findPreview } from '@/lib/trackPreview';

export const dynamic = 'force-dynamic';

// Musiqa kiti uchun pleyer manbasi: avval admin yuklagani ({src} yoki {videoId}), bo'lmasa YouTube qidiruvi.
// Env: YOUTUBE_API_KEY (YouTube Data API v3). Qidiruv kvotasi kuniga ~100 ta, shuning uchun har kit bir marta
// qidiriladi va natija KV'da saqlanadi. Faqat katalogdagi kit nomlari qabul qilinadi (kvotani behuda sarflamaslik uchun).
const memory = new Map();
const samples = new Map();

export async function GET(request) {
  const limited = await limitOr429(request, 'music-preview', { limit: 30, windowSec: 60 });
  if (limited) return limited;

  const name = (new URL(request.url).searchParams.get('name') || '').slice(0, 200);
  const own = (await readMusic())[name];
  if (own) return NextResponse.json(own.startsWith('yt:') ? { videoId: own.slice(3) } : { src: own });

  const { items } = await queryCatalog({ weaponType: 'music', query: name, limit: 120 });
  if (!name || !items.some((i) => i.name === name)) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  // rasmiy 30 soniyalik namuna (havolalar vaqtinchalik bo'lishi mumkin, shuning uchun faqat 1 soat eslab qolinadi)
  const hit = samples.get(name);
  const sample = hit && Date.now() - hit.at < 3600000 ? hit.track : await findPreview(name);
  if (sample) {
    // Deezer havolasi bir necha daqiqada eskiradi — faqat Apple'nikini eslab qolamiz
    if (sample.service === 'Apple Music') samples.set(name, { track: sample, at: Date.now() });
    return NextResponse.json({ src: sample.src, sample: { track: sample.track, link: sample.link, service: sample.service } });
  }

  const cacheKey = `oxy:music-video:${name.toLowerCase()}`;
  const cached = memory.get(cacheKey) || (kvEnabled ? await kvGet(cacheKey).catch(() => null) : null);
  if (cached) return NextResponse.json({ videoId: cached });

  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return NextResponse.json({ error: 'not_configured' }, { status: 503 });

  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.search = new URLSearchParams({
    part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '1', key,
    q: `CS2 ${name.replace('|', '')} MVP anthem`,
  }).toString();
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10000) }).catch(() => null);
  if (!res?.ok) return NextResponse.json({ error: 'search_failed' }, { status: 502 });
  const videoId = (await res.json()).items?.[0]?.id?.videoId;
  if (!/^[\w-]{11}$/.test(videoId || '')) return NextResponse.json({ error: 'no_video' }, { status: 404 });

  memory.set(cacheKey, videoId);
  if (kvEnabled) await kvSet(cacheKey, videoId).catch(() => {});
  return NextResponse.json({ videoId });
}
