'use client';

// Qurol modeli bo'yicha filtr (AWP, M4A4, Desert Eagle...): bir nechtasini tanlash mumkin.
import { useState } from 'react';
import { pick } from '@/lib/i18n';

const TITLE = { uz: 'Qurol modeli', ru: 'Модель оружия', en: 'Weapon', es: 'Arma', zh: '武器型号', tr: 'Silah', kk: 'Қару моделі' };
const SEARCH = { uz: 'Qidirish: AWP, Deagle…', ru: 'Поиск: AWP, Deagle…', en: 'Search: AWP, Deagle…', es: 'Buscar: AWP, Deagle…', zh: '搜索：AWP、Deagle…', tr: 'Ara: AWP, Deagle…', kk: 'Іздеу: AWP, Deagle…' };

// "Desert Eagle"ni "deagle", "M4A1-S"ni "m4a1s" deb ham topsin
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const ALIAS = { 'Desert Eagle': 'deagle', 'USP-S': 'usp', 'Glock-18': 'glock', 'AK-47': 'ak' };

export default function GunFilter({ weapons, selected, onToggle, lang }) {
  const [q, setQ] = useState('');
  const needle = norm(q);
  const list = weapons.filter((w) => !needle || norm(w.name + (ALIAS[w.name] || '')).includes(needle));
  // tanlanganlar tepada tursin
  list.sort((a, b) => selected.includes(b.name) - selected.includes(a.name));
  if (!weapons.length && !selected.length) return null;

  return (
    <div>
      <div className="label mb-2 !text-[10px]">{pick(TITLE, lang)}</div>
      <input
        type="text"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={pick(SEARCH, lang)}
        className="mb-2 w-full rounded-xl border border-line bg-ink/40 px-3 py-2 text-[13px] outline-none placeholder:text-muted/60 focus:border-white/40"
      />
      <div className="admin-scroll flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
        {list.map((w) => {
          const on = selected.includes(w.name);
          return (
            <button
              key={w.name}
              type="button"
              onClick={() => onToggle(w.name)}
              aria-pressed={on}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${on ? 'border-accent bg-accent text-ink' : 'border-line bg-white/[0.03] text-white/75 hover:border-white/40 hover:text-white'}`}
            >
              {w.name.replace('★ ', '')}
              <span className={`ml-1 ${on ? 'text-ink/60' : 'text-white/35'}`}>{w.count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
