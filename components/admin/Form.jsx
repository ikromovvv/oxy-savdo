// Admin formalari: yorliqli maydon, o'tkazgich, saqlash paneli
import { inputCls } from './ui';

export function Field({ label, hint, value, onChange, area, max, ...rest }) {
  const Tag = area ? 'textarea' : 'input';
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-xs font-semibold text-white/85">{label}</span>
        {max && <span className="text-[10px] tabular-nums text-muted">{String(value || '').length}/{max}</span>}
      </span>
      <Tag value={value || ''} onChange={(e) => onChange(e.target.value)} maxLength={max} rows={area ? 3 : undefined} className={inputCls} {...rest} />
      {hint && <span className="mt-1 block text-[11px] leading-snug text-muted">{hint}</span>}
    </label>
  );
}

export function Switch({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex items-center gap-3 text-sm font-medium">
      <span className={`relative h-6 w-11 flex-none rounded-full transition ${checked ? 'bg-emerald-500' : 'bg-white/15'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
      {label}
    </button>
  );
}

export function SaveBar({ dirty, msg, onSave }) {
  return (
    <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-panel/95 px-4 py-3 shadow-[0_10px_30px_rgba(0,0,0,0.5)] backdrop-blur">
      <span className={`text-xs font-medium ${dirty ? 'text-amber-300' : 'text-muted'}`}>{msg || (dirty ? "Saqlanmagan o'zgarish bor" : "Hammasi saqlangan")}</span>
      <button type="button" onClick={onSave} disabled={!dirty} className="btn-primary text-sm disabled:opacity-40">Saqlash</button>
    </div>
  );
}

// Bo'lim boshi: nima ekani va saytda qayerda ko'rinishi
export function Intro({ title, text, href }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="max-w-xl">
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
      </div>
      <a href={href} target="_blank" rel="noreferrer" className="rounded-xl border border-line px-3 py-2 text-xs font-medium text-white/80 transition hover:border-white/30 hover:text-white">
        Saytda ko'rish ↗
      </a>
    </div>
  );
}
