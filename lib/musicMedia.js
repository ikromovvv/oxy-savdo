// Admin yuklagan musiqalar: kit nomi -> "/api/video/<id>" (fayl) yoki "yt:<videoId>" (YouTube havolasi).
import { readDoc, writeDoc } from './jsonStore';

const DOC = 'music-media';

export function youtubeId(input) {
  const m = String(input || '').trim().match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})(?![\w-])/);
  return m ? m[1] : null;
}

// qabul qilinadigan qiymat: yuklangan fayl yo'li yoki YouTube havolasi; boshqasi -> null
export function cleanMedia(input) {
  const s = String(input || '').trim();
  if (/^\/api\/video\/[a-f0-9]{16}$/.test(s)) return s;
  const id = youtubeId(s);
  return id ? `yt:${id}` : null;
}

export const readMusic = () => readDoc(DOC, {});

export async function saveMusic(name, value) {
  const map = await readMusic();
  if (value) map[name] = value;
  else delete map[name];
  await writeDoc(DOC, map);
  return map;
}
