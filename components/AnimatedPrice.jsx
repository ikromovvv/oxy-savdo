'use client';

// Narx o'zgarganda raqam eski qiymatdan yangisiga sanab o'tadi; arzonlashsa yashil, qimmatlashsa qizil yonib o'chadi.
import { useEffect, useRef, useState } from 'react';
import { formatPrice } from '@/lib/products';

export default function AnimatedPrice({ value, format = formatPrice, className = '', duration = 600 }) {
  const [shown, setShown] = useState(value);
  const [flash, setFlash] = useState('');
  const prev = useRef(value);
  const raf = useRef(0);

  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    if (from === value || !Number.isFinite(from) || !Number.isFinite(value)) {
      setShown(value);
      return undefined;
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(value);
      return undefined;
    }
    setFlash(value < from ? 'price-flash-down' : 'price-flash-up');
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / duration);
      const e = 1 - (1 - k) ** 3;
      setShown(Math.round(from + (value - from) * e));
      if (k < 1) raf.current = requestAnimationFrame(tick);
      else setFlash('');
    };
    raf.current = requestAnimationFrame(tick);
    const off = setTimeout(() => setFlash(''), duration + 500);
    return () => {
      cancelAnimationFrame(raf.current);
      clearTimeout(off);
    };
  }, [value, duration]);

  return <span className={`${className} ${flash}`.trim()}>{format(shown)}</span>;
}
