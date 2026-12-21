'use client';

// Chat matnidagi karta va telefon raqamlari: bosilsa nusxalanadi
import { useState } from 'react';

// karta (16 raqam) | +998 telefon | ketma-ket 9–19 raqam
const NUMBERS = /(\b\d{4}[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}\b|\+998[ -]?\(?\d{2}\)?[ -]?\d{3}[ -]?\d{2}[ -]?\d{2}\b|\b\d{9,19}\b)/g;

async function copy(value) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // eski brauzer / Telegram ichidagi brauzer
    const t = document.createElement('textarea');
    t.value = value;
    t.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  }
}

function Num({ raw }) {
  const [done, setDone] = useState(false);
  const run = async () => {
    // qo'lda belgilayotgan bo'lsa — aralashmaymiz
    if (String(window.getSelection() || '')) return;
    if (!(await copy(raw.replace(/[^\d+]/g, '')))) return;
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  };
  return (
    <span
      role="button"
      tabIndex={0}
      title="Nusxalash uchun bosing"
      onClick={run}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), run())}
      className="relative cursor-pointer select-text whitespace-nowrap font-semibold underline decoration-dashed underline-offset-4"
    >
      {raw}
      {done && (
        <span role="status" className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white shadow-lg">
          Nusxalandi ✓
        </span>
      )}
    </span>
  );
}

export default function CopyText({ text }) {
  return String(text || '')
    .split(NUMBERS)
    .map((part, i) => (i % 2 ? <Num key={i} raw={part} /> : part));
}
