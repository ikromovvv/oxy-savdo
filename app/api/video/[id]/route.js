import { CHUNK, getPart, validVideoId } from '../../../../lib/videoStore';

export const dynamic = 'force-dynamic';

// Range so'rovlariga bitta bo'lak doirasida javob beradi — brauzer qolganini o'zi so'raydi
export async function GET(req, { params }) {
  const none = () => new Response('Not found', { status: 404 });
  if (!validVideoId(params.id)) return none();
  const raw = await getPart(params.id, 'meta');
  if (!raw) return none();
  const { size, type } = JSON.parse(raw);
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  let start = 0;
  if (m?.[1]) start = Number(m[1]);
  else if (m?.[2]) start = Math.max(0, size - Number(m[2]));
  if (start >= size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  const i = Math.floor(start / CHUNK);
  const part = await getPart(params.id, i);
  if (!part) return none();
  const chunk = Buffer.from(part, 'base64');
  let end = i * CHUNK + chunk.length - 1;
  if (m?.[1] && m[2]) end = Math.min(end, Number(m[2]));
  const body = chunk.subarray(start - i * CHUNK, end - i * CHUNK + 1);
  return new Response(body, {
    status: 206,
    headers: {
      'Content-Type': type,
      'Content-Length': String(body.length),
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
