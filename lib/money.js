// Narxlar bazada so'mda. Sayt tiliga qarab ko'rsatiladigan valyuta: uz→so'm, ru→₽, en→$, es→€, zh→¥, tr→₺, kk→₸.
// To'lov baribir so'mda — boshqa valyutalar Markaziy bank kursi bo'yicha taxminiy.
const CUR = {
  uz: { code: 'UZS', sym: "so'm" },
  ru: { code: 'RUB', sym: '₽' },
  en: { code: 'USD', sym: '$', before: true },
  es: { code: 'EUR', sym: '€', before: true },
  zh: { code: 'CNY', sym: '¥', before: true },
  tr: { code: 'TRY', sym: '₺' },
  kk: { code: 'KZT', sym: '₸' },
};

// 1 birlik = necha so'm (CBU javob bermasa ishlatiladigan zaxira qiymatlar)
export const FALLBACK_RATES = { USD: 12700, RUB: 155, EUR: 14500, CNY: 1780, TRY: 300, KZT: 24 };

let lang = 'uz';
let rates = { ...FALLBACK_RATES, UZS: 1 };

export function setPriceLang(l) {
  lang = l;
}
export function setRates(r) {
  rates = { ...rates, ...r, UZS: 1 };
}

const cur = () => CUR[lang] || CUR.uz;
export const isSom = () => cur().code === 'UZS';
export const currencySymbol = () => cur().sym;
export const toDisplay = (uzs) => Number(uzs) / rates[cur().code];
export const toUzs = (amount) => Math.round(Number(amount) * rates[cur().code]);

const wrap = (text) => (cur().before ? `${cur().sym}${text}` : `${text} ${cur().sym}`);
const digits = (n, d) => new Intl.NumberFormat('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);

export function formatSom(uzs) {
  return `${new Intl.NumberFormat('ru-RU').format(uzs)} so'm`;
}

export function formatPrice(uzs) {
  if (isSom()) return formatSom(uzs);
  const v = toDisplay(uzs);
  const cents = ['USD', 'EUR'].includes(cur().code) || (v > 0 && v < 100);
  return wrap(digits(v, cents ? 2 : 0));
}

// kartaga sig'adigan qisqa ko'rinish: "153 mln so'm", "$12.1K"
export function shortPrice(uzs) {
  const v = toDisplay(uzs);
  if (isSom()) return v < 1e6 ? formatSom(uzs) : `${(v / 1e6).toFixed(v < 1e7 ? 1 : 0)} mln so'm`;
  if (v >= 1e6) return wrap(`${(v / 1e6).toFixed(1)}M`);
  if (v >= 1e4) return wrap(`${(v / 1e3).toFixed(v < 1e5 ? 1 : 0)}K`);
  return formatPrice(uzs);
}

// Ikkinchi qatordagi "≈ $" faqat so'mli ko'rinishda kerak
export const showUsd = () => lang === 'uz';
