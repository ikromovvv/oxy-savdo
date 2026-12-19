// Savdodagi skin rasmi (Steam rasmlari o'z proksimiz orqali)
export default function DealThumb({ src, className = 'h-10 w-12' }) {
  const hash = String(src || '').split('/economy/image/')[1];
  return (
    <span className={`grid flex-none place-items-center overflow-hidden rounded-lg bg-white/[0.06] ${className}`}>
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={hash ? `/api/simg/${hash.split('/')[0]}?s=256` : src} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} className="h-full w-full object-contain p-0.5" />
      )}
    </span>
  );
}
