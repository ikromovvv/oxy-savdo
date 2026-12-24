// Musiqa kitini eshitish: YouTube'da shu kit qidiruvi yangi tabda ochiladi (o'yin audiosi saytga joylanmaydi).
import { pick } from '@/lib/i18n';

const LABEL = { uz: 'Eshitish', ru: 'Послушать', en: 'Listen', es: 'Escuchar', zh: '试听', tr: 'Dinle', kk: 'Тыңдау' };

export const listenUrl = (name) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`CS2 ${String(name).replace(/^StatTrak™ /, '').replace('|', '')}`)}`;

export default function ListenButton({ name, lang, className = '' }) {
  return (
    <a
      href={listenUrl(name)}
      target="_blank"
      rel="noopener noreferrer"
      className={`flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] py-2.5 text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/10 ${className}`}
    >
      <span aria-hidden="true">▶</span>
      {pick(LABEL, lang)}
    </a>
  );
}
