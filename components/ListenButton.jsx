'use client';

// Musiqa kitini sayt ichida eshitish: tugma bosilganda shu sahifada YouTube pleyeri ochiladi.
// Video topilmasa (yoki YOUTUBE_API_KEY hali qo'yilmagan bo'lsa) YouTube qidiruviga havola ko'rsatiladi.
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { pick } from '@/lib/i18n';

const LABEL = { uz: 'Eshitish', ru: 'Послушать', en: 'Listen', es: 'Escuchar', zh: '试听', tr: 'Dinle', kk: 'Тыңдау' };
const CLOSE = { uz: 'Yopish', ru: 'Закрыть', en: 'Close', es: 'Cerrar', zh: '关闭', tr: 'Kapat', kk: 'Жабу' };
const FAIL = {
  uz: "Pleyerni ochib bo'lmadi.", ru: 'Не удалось открыть плеер.', en: "Couldn't open the player.",
  es: 'No se pudo abrir el reproductor.', zh: '无法打开播放器。', tr: 'Oynatıcı açılamadı.', kk: 'Плеер ашылмады.',
};
const SAMPLE = {
  uz: '30 soniyalik namuna', ru: 'Отрывок 30 секунд', en: '30-second sample', es: 'Muestra de 30 segundos',
  zh: '30 秒试听', tr: '30 saniyelik örnek', kk: '30 секундтық үзінді',
};
const ON_YOUTUBE = { uz: "YouTube'da ochish", ru: 'Открыть на YouTube', en: 'Open on YouTube', es: 'Abrir en YouTube', zh: '在 YouTube 打开', tr: "YouTube'da aç", kk: 'YouTube-тен ашу' };

export const listenUrl = (name) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`CS2 ${String(name).replace(/^StatTrak™ /, '').replace(' |', '')}`)}`;

export default function ListenButton({ name, lang, className = '' }) {
  // null = yopiq, {} = yuklanmoqda, { videoId } | { src } | { failed }
  const [player, setPlayer] = useState(null);

  async function open() {
    setPlayer({});
    try {
      const res = await fetch(`/api/music-preview?name=${encodeURIComponent(name)}`);
      const data = await res.json();
      setPlayer((cur) => cur && (data.videoId || data.src ? data : { failed: true }));
    } catch {
      setPlayer((cur) => cur && { failed: true });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        className={`flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] py-2.5 text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/10 ${className}`}
      >
        <span aria-hidden="true">▶</span>
        {pick(LABEL, lang)}
      </button>

      {player &&
        createPortal(
          <div className="fixed inset-0 z-[100] grid place-items-center bg-black/80 p-4" onClick={() => setPlayer(null)}>
            <div className="w-full max-w-lg rounded-2xl border border-line bg-panel p-3" onClick={(e) => e.stopPropagation()}>
              <div className="mb-2 flex items-center justify-between gap-3">
                <div className="truncate text-sm font-semibold">{name}</div>
                <button type="button" onClick={() => setPlayer(null)} className="flex-none rounded-lg border border-line px-3 py-1 text-xs hover:border-white/40">
                  {pick(CLOSE, lang)}
                </button>
              </div>
              <div className="grid aspect-video w-full place-items-center overflow-hidden rounded-xl bg-black text-center text-sm">
                {player.src ? (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-3">
                    <video src={player.src} controls autoPlay playsInline className={player.sample ? 'h-14 w-full' : 'min-h-0 w-full flex-1'} />
                    {player.sample && (
                      <>
                        <div className="text-xs text-muted">{pick(SAMPLE, lang)}: {player.sample.track}</div>
                        <a href={player.sample.link} target="_blank" rel="noopener noreferrer" className="text-xs text-white underline">{player.sample.service}</a>
                      </>
                    )}
                  </div>
                ) : player.videoId ? (
                  <iframe
                    title={name}
                    src={`https://www.youtube-nocookie.com/embed/${player.videoId}?autoplay=1&playsinline=1&rel=0`}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                ) : player.failed ? (
                  <div className="space-y-2 p-4 text-muted">
                    <div>{pick(FAIL, lang)}</div>
                    <a href={listenUrl(name)} target="_blank" rel="noopener noreferrer" className="inline-block text-white underline">
                      {pick(ON_YOUTUBE, lang)}
                    </a>
                  </div>
                ) : (
                  <span className="text-muted">…</span>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
