'use client';

import { pick } from '@/lib/i18n';
import Link from 'next/link';
import { useRef, useState } from 'react';
import gsap from 'gsap';
import { useStore } from './StoreProvider';
import { formatPrice } from '@/lib/products';

const STEAM_IMAGE_RE = /steamstatic\.com\/economy\/image\//;

// priority — birinchi ekrandagi katta rasm (mahsulot sahifasi): darhol yuklanadi; qolganlari sust (lazy)
export function ProductMedia({ product, className = '', innerRef, src, priority = false }) {
  const rawImage = src || product.image || '';
  // Steam CDN rasmlari — shaffof hoshiyali "icon" bo'lgani uchun kattaroq
  // o'lchamda so'raymiz va kartada TO'LIQ ko'rsatamiz (object-contain).
  const isSteamImage = STEAM_IMAGE_RE.test(rawImage) && !/\/\d+fx\d+f$/.test(rawImage);
  // kartada 384x288 yetarli (512x384 ga nisbatan ~45% yengil); katta rasm (priority) — 512x384
  // Steam rasmlari o'zimizning keshlovchi proksi orqali (O'zbekistondan Steam CDN sekin) — /api/simg
  const steamHash = isSteamImage ? rawImage.split('/economy/image/')[1] : null;
  const proxied = steamHash ? `/api/simg/${steamHash}?s=${priority ? 512 : 384}` : rawImage;
  // rasm ochilmasa: avval to'g'ridan-to'g'ri manbadan, u ham bo'lmasa — nomi (buzilgan "?" belgisi o'rniga)
  const [failed, setFailed] = useState({ of: '', n: 0 });
  const tries = failed.of === rawImage ? failed.n : 0;
  const image = tries === 0 ? proxied : tries === 1 && proxied !== rawImage ? rawImage : '';

  return (
    <div className={`product-media relative overflow-hidden ${className}`}>
      <div
        ref={innerRef}
        className={`h-full w-full bg-gradient-to-br ${product.tone || 'from-white/10 to-black'} will-change-transform`}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={product.name}
            draggable={false}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            onError={() => setFailed({ of: rawImage, n: tries + 1 })}
            className={
              isSteamImage
                ? 'h-full w-full scale-105 object-contain p-2'
                : 'h-full w-full object-cover'
            }
          />
        ) : (
          <div className="grid h-full w-full place-items-center">
            <span className="px-6 text-center text-xl font-semibold tracking-tight text-white/85">
              {product.name}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ProductCard({ product }) {
  const { t, lang, add } = useStore();
  const [done, setDone] = useState(false);
  const cardRef = useRef(null);
  const mediaRef = useRef(null);
  const btnRef = useRef(null);

  // touch qurilmalarda hover effekti kerak emas
  const fine = () =>
    typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches;

  const onEnter = () => {
    if (!fine()) return;
    gsap.to(mediaRef.current, { scale: 1.06, duration: 0.6, ease: 'power3.out' });
    gsap.to(cardRef.current, { y: -6, duration: 0.45, ease: 'power3.out' });
  };

  const onLeave = () => {
    if (!fine()) return;
    gsap.to(mediaRef.current, { scale: 1, duration: 0.6, ease: 'power3.out' });
    gsap.to(cardRef.current, { y: 0, duration: 0.45, ease: 'power3.out' });
  };

  const onAdd = () => {
    add(product);
    setDone(true);
    gsap.fromTo(
      btnRef.current,
      { scale: 0.88 },
      { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.5)' }
    );
    gsap.fromTo(
      cardRef.current,
      { boxShadow: '0 0 0 0 rgba(255,255,255,0.45)' },
      { boxShadow: '0 0 0 6px rgba(255,255,255,0)', duration: 0.7, ease: 'power2.out' }
    );
    setTimeout(() => setDone(false), 1200);
  };

  return (
    <div
      ref={cardRef}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      className="card flex flex-col overflow-hidden p-3 transition-colors hover:border-accent/35"
    >
      <Link href={`/mahsulot/${product.id}`} className="relative block">
        {product.badge && (
          <span className="absolute left-2 top-2 z-10 rounded-full border border-line bg-ink/80 px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted backdrop-blur">
            {pick(product.badge, lang)}
          </span>
        )}
        <ProductMedia product={product} innerRef={mediaRef} className="aspect-[4/3] rounded-xl" />
      </Link>

      <div className="flex flex-1 flex-col p-3">
        <Link
          href={`/mahsulot/${product.id}`}
          className="text-[15px] font-medium leading-snug transition-colors hover:text-accent"
        >
          {product.name}
        </Link>

        <p className="mt-2 line-clamp-2 text-sm text-muted">{pick(product.short, lang)}</p>

        <div className="mt-4 flex items-center justify-between pt-2">
          <span className="text-sm font-semibold">{formatPrice(product.price)}</span>
          <button
            ref={btnRef}
            onClick={onAdd}
            className={`rounded-full px-4 py-2 text-xs font-medium transition-colors ${
              done ? 'bg-accent text-ink' : 'border border-line text-white/85 hover:border-white/40'
            }`}
          >
            {done ? t('added') : t('add_to_cart')}
          </button>
        </div>
      </div>
    </div>
  );
}
