// Musiqa kiti uchun rasmiy 30 soniyalik namuna: avval iTunes, keyin Deezer (ikkalasi ham kalitsiz).
// Ijrochi nomi mos kelishi va trek yoki albom nomida kit nomi bo'lishi shart — aks holda boshqa qo'shiq chalinib qolmasin.
const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

export function splitKit(name) {
  const rest = String(name || '').replace(/^StatTrak™ /, '').replace(/^Music Kit \| /, '');
  const at = rest.search(/[,:]/);
  return at < 0 ? { artist: rest, title: '' } : { artist: rest.slice(0, at).trim(), title: rest.slice(at + 1).trim() };
}

export function pickTrack(name, tracks) {
  const { artist, title } = splitKit(name);
  const a = norm(artist.split(' & ')[0]);
  const t = norm(title);
  if (!a || !t) return null;
  const same = tracks.filter((x) => x.src && norm(x.artist).includes(a));
  return same.find((x) => norm(x.track).includes(t)) || same.find((x) => norm(x.album).includes(t)) || null;
}

async function json(url) {
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) }).catch(() => null);
  return res?.ok ? res.json().catch(() => null) : null;
}

export async function findPreview(name) {
  const { artist, title } = splitKit(name);
  const term = encodeURIComponent(`${artist} ${title}`);

  const apple = await json(`https://itunes.apple.com/search?term=${term}&media=music&entity=song&limit=15`);
  const fromApple = pickTrack(name, (apple?.results || []).map((x) => ({
    artist: x.artistName, track: x.trackName, album: x.collectionName, src: x.previewUrl, link: x.trackViewUrl, service: 'Apple Music',
  })));
  if (fromApple) return fromApple;

  const deezer = await json(`https://api.deezer.com/search?q=${term}&limit=15`);
  return pickTrack(name, (deezer?.data || []).map((x) => ({
    artist: x.artist?.name, track: x.title, album: x.album?.title, src: x.preview, link: x.link, service: 'Deezer',
  })));
}
