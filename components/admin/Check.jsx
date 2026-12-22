// Admin ro'yxatlarida tanlash belgisi (dumaloq checkbox)
export default function Check({ checked, onChange, disabled, label, className = '' }) {
  return (
    <span className={`relative inline-grid h-5 w-5 flex-none place-items-center ${className}`}>
      <input type="checkbox" checked={checked} onChange={onChange} disabled={disabled} aria-label={label} className="peer absolute inset-0 z-10 cursor-pointer appearance-none rounded-full border border-white/30 bg-white/5 transition checked:border-rose-500 checked:bg-rose-500 hover:border-white/60 focus-visible:ring-2 focus-visible:ring-white/50 disabled:cursor-not-allowed disabled:opacity-30" />
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="pointer-events-none z-20 h-3 w-3 scale-50 text-white opacity-0 transition peer-checked:scale-100 peer-checked:opacity-100">
        <path d="M5 13l4 4L19 7" />
      </svg>
    </span>
  );
}
