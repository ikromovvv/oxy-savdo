'use client';

import { showUsd } from '@/lib/money';
import Link from 'next/link';
import { ShoppingCart, Check, Send, ArrowUpRight } from './icons';
import { useStore } from './StoreProvider';
import { WearBar } from './SkinCard';
import { rarityRgb } from '@/lib/skinMeta';
import { formatPrice } from '@/lib/products';

// Telegram kanaldagi bitta skin e'loni (rarity rangida neon, aniq float belgisi).
export default function TgSkinCard({ item: p, onOpen }) {
  const { t, add, items, setCartOpen } = useStore();
  const inCart = items.some((x) => x.id === p.id);
  const sold = p.status === 'sold';
  const rgb = rarityRgb(p.rarityColor || '#ffffff');
  const color = p.rarityColor || '#ffffff';

  return (
    <div
      className={`group relative flex flex-col overflow-hidden rounded-2xl border backdrop-blur-md transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_0_26px_var(--rglow)] ${sold ? 'opacity-70' : ''}`}
      style={{
        borderColor: `rgba(${rgb}, 0.32)`,
        background: 'linear-gradient(180deg, rgba(22,28,38,0.65) 0%, rgba(18,18,20,0.55) 100%)',
        boxShadow: `0 0 16px rgba(${rgb}, 0.16), inset 0 0 0 1px rgba(255,255,255,0.03)`,
        '--rglow': `rgba(${rgb}, 0.38)`,
      }}
    >
      <span
        className="absolute inset-x-0 top-0 z-10 h-[2px]"
        style={{ background: color, boxShadow: `0 0 12px ${color}` }}
        aria-hidden="true"
      />

      {/* rasm */}
      <Link
        href={`/telegram-skinlar/${String(p.id).split('/')[1]}`}
        className="relative block w-full px-2 pb-1 pt-4 text-left sm:px-3 sm:pt-5"
        aria-label={p.name}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[45%] h-32 w-32 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-25 blur-3xl"
          style={{ background: color }}
        />
        <div className="relative aspect-[233/136] w-full overflow-hidden rounded-lg border border-white/5 bg-black/40">
          {p.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={p.image}
              alt={p.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const el = e.currentTarget;
                if (p.fallbackImage && el.dataset.fb !== '1') {
                  el.dataset.fb = '1';
                  el.src = p.fallbackImage;
                  el.className = el.className.replace('object-cover', 'object-contain p-2');
                }
              }}
              draggable={false}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="grid h-full w-full place-items-center px-4 text-center text-sm font-semibold text-white/60">{p.name}</div>
          )}
          {sold && (
            <span className="absolute inset-0 grid place-items-center bg-black/55">
              <span className="-rotate-12 rounded-md border-2 border-rose-400/80 px-3 py-1 text-lg font-extrabold tracking-widest text-rose-300">
                {t('tg_sold')}
              </span>
            </span>
          )}
        </div>
      </Link>

      {p.stattrak && (
        <span className="absolute left-4 top-6 z-20 rounded-md border border-line bg-black/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent backdrop-blur">
          StatTrak™
        </span>
      )}

      {/* tana */}
      <div className="flex flex-1 flex-col px-2.5 pb-3 pt-1.5 sm:px-3.5 sm:pb-3.5">
        <Link href={`/telegram-skinlar/${String(p.id).split('/')[1]}`} className="line-clamp-1 text-[13px] font-semibold leading-tight hover:text-white/80 sm:text-sm">
          {p.name}
        </Link>

        {p.quality && <WearBar wear={p.quality} minFloat={p.minFloat} maxFloat={p.maxFloat} value={p.float} />}

        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          {p.float != null && (
            <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-white/80">Float {p.float}</span>
          )}
          {p.noBan && (
            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300">{t('tg_noban')}</span>
          )}
          {p.unban && (
            <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">
              {t('tg_unban')}: {p.unban}
            </span>
          )}
        </div>

        <div className="mt-auto pt-2">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="whitespace-nowrap text-[15px] font-bold leading-tight sm:text-base">
                {p.priceUzs != null ? formatPrice(p.priceUzs) : sold ? '—' : t('tg_price_ask')}
              </div>
              {showUsd() && p.priceUsdShown != null && !sold && (
                <div className="text-[11px] text-muted">{p.usdApprox ? '≈ ' : ''}${p.priceUsdShown}</div>
              )}
            </div>
            {!sold && p.priceUzs != null && (
              <button
                type="button"
                onClick={() =>
                  inCart
                    ? setCartOpen(true)
                    : add({
                        id: p.id,
                        kind: 'tgskin',
                        name: `${p.stattrak ? 'StatTrak™ ' : ''}${p.name}`,
                        price: p.priceUzs,
                        image: p.image,
                        wear: p.qualityName || p.quality,
                      })
                }
                aria-label={inCart ? t('tg_in_cart') : t('tg_add')}
                title={inCart ? t('tg_in_cart') : t('tg_add')}
                className={`grid h-9 w-9 flex-none place-items-center rounded-xl border transition-all duration-300 hover:-translate-y-0.5 active:scale-95 sm:h-10 sm:w-10 ${
                  inCart
                    ? 'border-accent/60 bg-accent/15 text-accent'
                    : 'border-accent bg-accent text-ink shadow-[0_4px_14px_rgba(255,255,255,0.25)] hover:shadow-[0_6px_20px_rgba(255,255,255,0.45)]'
                }`}
              >
                {inCart ? <Check className="h-[18px] w-[18px]" strokeWidth={2.75} /> : <ShoppingCart className="h-[18px] w-[18px]" strokeWidth={2.25} />}
              </button>
            )}
          </div>

          {sold ? (
            <div className="mt-3 w-full rounded-xl border border-line py-2.5 text-center text-sm font-semibold text-muted">
              {t('tg_sold')}
            </div>
          ) : (
            <div className="mt-2.5 flex items-stretch gap-1.5 sm:gap-2">
              <a
                href={p.buyUrl}
                target="_blank"
                rel="noreferrer"
                style={{ borderColor: `rgba(${rgb}, 0.45)`, background: `linear-gradient(180deg, rgba(${rgb}, 0.2), rgba(${rgb}, 0.07))` }}
                className="flex min-h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 text-center text-[11px] font-semibold leading-tight text-white transition-all duration-300 hover:-translate-y-0.5 hover:brightness-125 active:scale-[0.98] sm:min-h-10 sm:text-[13px]"
              >
                <Send className="hidden h-3.5 w-3.5 flex-none sm:block" strokeWidth={2.25} />
                <span className="sm:whitespace-nowrap">{t('tg_buy')}</span>
              </a>
              <a
                href={p.link}
                target="_blank"
                rel="noreferrer"
                title={t('tg_view_post')}
                aria-label={t('tg_view_post')}
                className="grid w-9 flex-none place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-muted transition hover:border-white/40 hover:bg-white/[0.08] hover:text-white sm:w-10"
              >
                <ArrowUpRight className="h-4 w-4" strokeWidth={2.25} />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
