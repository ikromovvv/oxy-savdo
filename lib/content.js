// Admin tahrirlaydigan kontent: "Pul ishlash" sahifasi va burchakdagi e'lon (Telegram kanal).
import { parseTradeUrl } from './steamTrade';

const str = (v, n) => String(v ?? '').trim().slice(0, n);
// faqat sayt ichidagi yo'l yoki https havola (javascript: va h.k. o'tmaydi)
export const safeUrl = (v) => {
  const u = str(v, 500);
  return /^https:\/\/[^\s]+$/i.test(u) || /^\/(?!\/)[^\s\\]*$/.test(u) ? u : '';
};

export function cleanEarn(d) {
  return {
    title: str(d?.title, 80),
    sub: str(d?.sub, 300),
    cards: (Array.isArray(d?.cards) ? d.cards : [])
      .slice(0, 12)
      .map((c) => ({ title: str(c?.title, 80), text: str(c?.text, 600), button: str(c?.button, 40), href: safeUrl(c?.href), image: safeUrl(c?.image), video: safeUrl(c?.video) }))
      .filter((c) => c.title || c.text),
  };
}

export function cleanAd(d) {
  return { enabled: d?.enabled !== false, title: str(d?.title, 80), text: str(d?.text, 160), href: safeUrl(d?.href), image: safeUrl(d?.image), video: safeUrl(d?.video) };
}

// Telegram bot adminlari (Yordam sahifasi) va sotilgan skin yuboriladigan trade-link
const username = (v) => {
  const u = str(v, 80).replace(/^(https?:\/\/)?(t\.me\/)?@?/i, '');
  return /^[A-Za-z0-9_]{4,32}$/.test(u) ? u : '';
};
export function cleanBot(d) {
  return {
    bot: username(d?.bot),
    admins: (Array.isArray(d?.admins) ? d.admins : [])
      .slice(0, 12)
      .map((a) => ({ name: str(a?.name, 40), username: username(a?.username) }))
      .filter((a) => a.username),
    tradeUrl: parseTradeUrl(d?.tradeUrl)?.url || '',
  };
}

export const CONTENT = { earn: cleanEarn, ad: cleanAd, tgbot: cleanBot };
