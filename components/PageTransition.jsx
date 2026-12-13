'use client';

// Sahifadan sahifaga o'tishdagi animatsiya: ichki havola bosilganda o'ng tomondan qora panel
// (OXY yozuvi bilan) siljib kelib ekranni yopadi, yangi sahifaga o'tiladi va panel chap tomonga ketib ochadi.
// Oddiy brauzer navigatsiyasi (Ctrl+klik, yangi oyna, /api, tashqi havola, orqaga/oldinga) o'zgarmaydi.

import { useCallback, useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import gsap from 'gsap';
import OxyLogo from './OxyLogo';

const SKIP_PREFIXES = ['/admin', '/rozigrish/app', '/api/'];

export default function PageTransition() {
  const router = useRouter();
  const pathname = usePathname();
  const panelRef = useRef(null);
  const logoRef = useRef(null);
  const pendingRef = useRef(null); // { href, timer }
  const coveredRef = useRef(false); // panel ekranni to'liq yopdimi
  const routedRef = useRef(false); // yangi sahifa ochildimi
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  const reveal = useCallback(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const p = pendingRef.current;
    if (p?.timer) clearTimeout(p.timer);
    pendingRef.current = null;
    coveredRef.current = false;
    routedRef.current = false;
    gsap.killTweensOf(panel);
    gsap.to(logoRef.current, { opacity: 0, scale: 1.06, duration: 0.25, ease: 'power2.in' });
    gsap.to(panel, {
      xPercent: -100,
      duration: 0.6,
      delay: 0.12,
      ease: 'power3.inOut',
      onComplete: () => {
        gsap.set(panel, { xPercent: 100, visibility: 'hidden' });
      },
    });
  }, []);

  // yangi sahifa ochilganda panelni olib tashlaymiz
  useEffect(() => {
    if (!pendingRef.current) return;
    routedRef.current = true;
    if (coveredRef.current) reveal();
  }, [pathname, reveal]);

  useEffect(() => {
    gsap.set(panelRef.current, { xPercent: 100, visibility: 'hidden' });

    const onClick = (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      // havola ichidagi tugma (sevimli, savatga...) o'z ishini qilsin
      if (e.target.closest?.('button, [role="button"], input, select, textarea, label')) return;
      const a = e.target.closest?.('a[href]');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      let url;
      try {
        url = new URL(a.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      const path = url.pathname;
      if (path === pathRef.current) return; // shu sahifa (masalan filtr / #anchor) — animatsiyasiz
      if (SKIP_PREFIXES.some((x) => path.startsWith(x) || pathRef.current.startsWith(x))) return;
      // capture bosqichida ushlaymiz: Next <Link> o'z navigatsiyasini boshlab ulgurmasin
      e.preventDefault();
      e.stopPropagation();
      if (pendingRef.current) return;

      const href = url.pathname + url.search + url.hash;
      const panel = panelRef.current;
      pendingRef.current = { href, timer: setTimeout(reveal, 4500) }; // zaxira: o'tish bo'lmasa ham ochamiz
      coveredRef.current = false;
      routedRef.current = false;
      gsap.killTweensOf(panel);
      gsap.set(panel, { xPercent: 100, visibility: 'visible' });
      gsap.set(logoRef.current, { opacity: 0, scale: 0.92 });
      gsap.to(panel, {
        xPercent: 0,
        duration: 0.5,
        ease: 'power3.inOut',
        onComplete: () => {
          coveredRef.current = true;
          if (routedRef.current) reveal();
          else router.push(href);
        },
      });
      gsap.to(logoRef.current, { opacity: 1, scale: 1, duration: 0.45, delay: 0.2, ease: 'power2.out' });
    };

    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [router, reveal]);

  return (
    <div
      ref={panelRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[100] grid place-items-center bg-[#05080a]"
      style={{ visibility: 'hidden' }}
    >
      <div ref={logoRef} style={{ opacity: 0 }}>
        <OxyLogo size={72} />
      </div>
    </div>
  );
}
