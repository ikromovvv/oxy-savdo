'use client';

// Qor animatsiyasi (yangi yil kayfiyati): fon qatlamida (kartalar orqasida), yengil canvas, bosishlarga xalaqit bermaydi.
// Tizimda "harakatni kamaytirish" yoqilgan bo'lsa, sahifa yashirin bo'lsa yoki admin/mini-ilovada ishlamaydi.

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

export default function Snow() {
  const ref = useRef(null);
  const pathname = usePathname();
  const off = pathname?.startsWith('/admin') || pathname?.startsWith('/rozigrish/app');

  useEffect(() => {
    if (off) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let raf = 0;
    let flakes = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const make = (initial) => ({
      x: Math.random() * w,
      y: initial ? Math.random() * h : -10,
      r: 0.7 + Math.random() * 1.6,
      v: 0.12 + Math.random() * 0.3,
      sway: Math.random() * Math.PI * 2,
      amp: 0.1 + Math.random() * 0.3,
    });

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(180, Math.round((w * h) / 8000));
      flakes = Array.from({ length: n }, () => make(true));
    };

    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const f of flakes) {
        f.y += f.v;
        f.sway += 0.003;
        f.x += Math.sin(f.sway) * f.amp;
        if (f.y > h + 5) Object.assign(f, make(false));
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(tick);
    };

    resize();
    raf = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [off]);

  if (off) return null;
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[1]" />;
}
