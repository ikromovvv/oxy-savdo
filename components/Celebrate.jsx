'use client';

// Muvaffaqiyatli xarid bayrami: konfetti + sarlavha. Har bir buyurtma uchun bir marta.
import { useEffect, useRef, useState } from 'react';

const COLORS = ['#ffffff', '#f5e9c8', '#7dd3fc', '#c084fc', '#f87171', '#facc15', '#4ade80'];

export default function Celebrate({ id, title, text }) {
  const canvasRef = useRef(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const key = `oxy:celebrated:${id}`;
    try {
      if (localStorage.getItem(key)) return undefined;
      localStorage.setItem(key, '1');
    } catch {
      /* private rejim — har safar ko'rsatamiz */
    }
    setShow(true);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hide = setTimeout(() => setShow(false), reduce ? 2500 : 4200);
    if (reduce) return () => clearTimeout(hide);

    const cv = canvasRef.current;
    const ctx = cv.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0;
    let H = 0;
    const resize = () => {
      W = innerWidth;
      H = innerHeight;
      cv.width = W * dpr;
      cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const parts = [];
    const burst = (x, y, n) => {
      for (let i = 0; i < n; i += 1) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
        const v = 8 + Math.random() * 11;
        parts.push({
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          w: 6 + Math.random() * 6,
          h: 4 + Math.random() * 5,
          r: Math.random() * 6.28,
          vr: (Math.random() - 0.5) * 0.4,
          c: COLORS[(Math.random() * COLORS.length) | 0],
          life: 1,
        });
      }
    };
    burst(W * 0.2, H * 0.9, 70);
    burst(W * 0.8, H * 0.9, 70);
    const t2 = setTimeout(() => burst(W * 0.5, H * 0.95, 60), 450);

    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, W, H);
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const p = parts[i];
        p.vy += 0.3;
        p.vx *= 0.992;
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.vr;
        p.life -= 0.0075;
        if (p.life <= 0 || p.y > H + 30) {
          parts.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life * 2);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (parts.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(hide);
      clearTimeout(t2);
      window.removeEventListener('resize', resize);
    };
  }, [id]);

  if (!show) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-[110]" aria-live="polite">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div className="celebrate-banner absolute left-1/2 top-[18%] -translate-x-1/2 rounded-2xl border border-white/20 bg-black/70 px-7 py-4 text-center shadow-[0_20px_60px_rgba(0,0,0,.6)] backdrop-blur">
        <div className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</div>
        {text && <div className="mt-1 text-sm text-white/70">{text}</div>}
      </div>
    </div>
  );
}
