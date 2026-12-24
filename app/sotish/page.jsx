'use client';

import { USD_UZS } from '@/lib/rate';
import { formatPrice } from '@/lib/money';
import { saveDeal } from '@/lib/deal';

import { RotateCw, SortLabel, Check } from '@/components/icons';
import { useEffect, useMemo, useState } from 'react';
import { useStore } from '@/components/StoreProvider';
import SteamLoginGate from '@/components/SteamLoginGate';
import Select from '@/components/Select';
import { isValidTradeUrl } from '@/lib/steamTrade';
import { SELL_ITEM_MIN_UZS, SELL_MIN_UZS } from '@/lib/sellPricing';

const EXTERIOR_SHORT = {
  'Factory New': 'FN',
  'Minimal Wear': 'MW',
  'Field-Tested': 'FT',
  'Well-Worn': 'WW',
  'Battle-Scarred': 'BS',
};

export default function SotishPage() {
  const { t, user, userLoading } = useStore();
  // trade-link bir marta kiritiladi (xarid bilan bitta xotira)
  const [tradeUrl, setTradeUrl] = useState('');
  const [tradeErr, setTradeErr] = useState(false);
  useEffect(() => {
    try {
      const v = user?.steamid && localStorage.getItem(`oxy:trade:${user.steamid}`);
      if (v) setTradeUrl(v);
    } catch {}
  }, [user?.steamid]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [errorDetail, setErrorDetail] = useState(null);
  const [stale, setStale] = useState(false);
  const [rate, setRate] = useState(USD_UZS); // 1 USD = ? so'm
  const [query, setQuery] = useState('');

  // qidiruv header'dagi maydondan keladi (URL ?q= yoki 'oxy:search' hodisasi)
  useEffect(() => {
    setQuery(new URLSearchParams(window.location.search).get('q') || '');
    const h = (e) => setQuery(String(e.detail ?? ''));
    window.addEventListener('oxy:search', h);
    return () => window.removeEventListener('oxy:search', h);
  }, []);
  const [sort, setSort] = useState('price_desc');
  const [selected, setSelected] = useState(() => new Set());
  const [payout, setPayout] = useState('balance');
  const [payoutPct, setPayoutPct] = useState({ balance: 85, crypto: 83, cards: 82 });
  const [step, setStep] = useState('list'); // list | sending | ok | err
  const [dup, setDup] = useState(false);

  useEffect(() => {
    if (!user) return;
    loadInventory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function loadInventory() {
    setLoading(true);
    setError(null);
    setErrorDetail(null);
    setStale(false);
    setSelected(new Set());
    try {
      const res = await fetch('/api/inventory');
      const data = await res.json();
      if (data.error) {
        setError(data.error);
        setErrorDetail(data.detail || (data.status ? `HTTP ${data.status}` : null));
        setItems([]);
      } else {
        setItems(data.items || []);
        setStale(Boolean(data.stale));
        if (data.rate > 0) setRate(data.rate);
        if (data.payoutPct) setPayoutPct(data.payoutPct);
      }
    } catch (e) {
      setError('fetch_failed');
      setErrorDetail(e?.message || null);
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    let list = items.filter((i) => i.marketable);
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter((i) => i.name.toLowerCase().includes(q));
    }
    return [...list].sort((a, b) => {
      const pa = a.price ?? -1;
      const pb = b.price ?? -1;
      return sort === 'price_asc' ? pa - pb : pb - pa;
    });
  }, [items, query, sort]);

  // sotuvchiga to'lanadigan narx = bozor narxi × to'lov usuli foizi
  const pct = (payoutPct[payout] ?? 85) / 100;
  const offer = (i) => Math.round((i.price || 0) * pct * 100) / 100;
  // juda arzon skin sotilmaydi (to'lov usuli o'zgarsa narx ham o'zgaradi)
  const canSell = (i) => i.price != null && Math.round(offer(i) * rate) >= SELL_ITEM_MIN_UZS;
  const selectedItems = items.filter((i) => selected.has(i.assetid) && canSell(i));
  const total = selectedItems.reduce((s, i) => s + offer(i), 0);
  const uzs = (usd) => formatPrice(Math.round(usd * rate));
  const tooSmall = Math.round(total * rate) < SELL_MIN_UZS;

  function toggle(it) {
    if (!canSell(it)) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(it.assetid)) next.delete(it.assetid);
      else next.add(it.assetid);
      return next;
    });
  }

  function selectAll() {
    const sellable = filtered.filter(canSell).map((i) => i.assetid);
    const allSelected = sellable.length > 0 && sellable.every((id) => selected.has(id));
    setSelected(allSelected ? new Set() : new Set(sellable));
  }

  async function submit(e) {
    e.preventDefault();
    setStep('sending');
    setTradeErr(false);
    try {
      const res = await fetch('/api/sell', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: selectedItems.map((i) => ({ name: i.name, exterior: i.exterior, price: offer(i), marketPrice: i.price, assetid: i.assetid, icon: i.icon })),
          total,
          payout,
          tradeUrl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'failed');
      setStep('ok');
      try {
        localStorage.setItem(`oxy:trade:${user.steamid}`, tradeUrl.trim());
      } catch {}
      try {
        saveDeal({ type: 'sell', id: data.id, ref: data.id, total: Math.round(total * rate), at: Date.now(), steamid: user?.steamid, items: selectedItems.map((i) => ({ name: i.name, price: Math.round(offer(i) * rate), image: i.icon })) });
        window.location.assign('/savdo');
      } catch {}
    } catch (e2) {
      setTradeErr(e2.message === 'trade_url_invalid');
      setDup(e2.message === 'already_submitted');
      setStep('err');
    }
  }

  // Steam bilan kirilmagan — orqa fonda xira (blur) katalog, markazda avtorizatsiya oynasi
  if (!userLoading && !user) {
    return <SteamLoginGate title={t('sell_title')} />;
  }

  if (step === 'ok') {
    return (
      <section className="container-site flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
        <div className="text-2xl font-semibold">{t('sell_ok_title')}</div>
        <p className="mt-2 max-w-sm text-sm text-muted">{t('sell_ok_text')}</p>
        <button
          onClick={() => {
            setStep('list');
            loadInventory();
          }}
          className="btn-primary mt-8"
        >
          {t('sell_title')}
        </button>
      </section>
    );
  }

  return (
    <section className="container-wide pb-10 pt-4">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* CHAP: TOOLBAR + GRID */}
        <div className="min-w-0 flex-1">
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <button
              onClick={loadInventory}
              title={t('sell_refresh')}
              className="grid h-11 w-11 place-items-center rounded-xl border border-line transition hover:border-white/40"
            >
              <RotateCw className="h-4 w-4" strokeWidth={2} />
            </button>

            <div className="flex-1" />

            <Select
              value={sort}
              onChange={setSort}
              options={[
                { value: 'price_desc', label: <SortLabel text={t('sell_sort_price')} dir="desc" /> },
                { value: 'price_asc', label: <SortLabel text={t('sell_sort_price')} dir="asc" /> },
              ]}
            />

            <button
              onClick={selectAll}
              className="rounded-full border border-line px-4 py-2.5 text-sm transition hover:border-white/40"
            >
              {t('sell_select_all')}
            </button>
          </div>

          {loading && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 min-[1700px]:grid-cols-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="card aspect-[3/4] animate-pulse bg-white/5" />
              ))}
            </div>
          )}

          {!loading && error === 'private' && (
            <div className="card mx-auto max-w-lg p-8 text-left">
              <p className="text-center text-sm font-medium text-white/85">{t('sell_private')}</p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-muted">
                <li>{t('sell_private_reason1')}</li>
                <li>{t('sell_private_reason2')}</li>
              </ul>

              <div className="mt-6 border-t border-line pt-5">
                <ol className="space-y-2 text-xs text-white/80">
                  {[
                    t('sell_private_step1'),
                    t('sell_private_step2'),
                    t('sell_private_step3'),
                    t('sell_private_step4'),
                  ].map((step, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="grid h-5 w-5 flex-none place-items-center rounded-full bg-white/10 text-[10px] font-semibold">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-6 flex justify-center gap-3">
                <a
                  href="https://steamcommunity.com/my/edit/settings"
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost"
                >
                  Steam
                </a>
                <button onClick={loadInventory} className="btn-primary">
                  {t('sell_refresh')}
                </button>
              </div>

              {errorDetail && (
                <p className="mt-4 break-all text-center font-mono text-[11px] text-muted/50">{errorDetail}</p>
              )}
            </div>
          )}

          {!loading && error && error !== 'private' && (
            <div className="card p-8 text-center">
              <p className="text-sm text-white/85">
                {error === 'rate_limited'
                  ? t('sell_rate_limited')
                  : error === 'network_error'
                  ? t('sell_network_error')
                  : t('sell_error')}
              </p>
              <button onClick={loadInventory} className="btn-ghost mt-5">
                {t('sell_refresh')}
              </button>
              {errorDetail && (
                <p className="mt-4 break-all font-mono text-[11px] text-muted/70">{errorDetail}</p>
              )}
            </div>
          )}

          {!loading && !error && filtered.length === 0 && (
            <div className="card p-8 text-center">
              <p className="text-sm text-muted">{t('sell_empty')}</p>
            </div>
          )}

          {!loading && !error && stale && (
            <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300">
              Steam hozir javob bermadi — oxirgi saqlangan inventar ko&apos;rsatilyapti. Yangilash uchun birozdan so&apos;ng qayta urinib ko&apos;ring.
            </div>
          )}

          {!loading && !error && filtered.length > 0 && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 min-[1700px]:grid-cols-6">
              {filtered.map((it) => {
                const priced = it.price != null;
                const sellable = canSell(it);
                const isSelected = sellable && selected.has(it.assetid);
                return (
                  <button
                    key={it.assetid}
                    type="button"
                    onClick={() => toggle(it)}
                    disabled={!sellable}
                    className={`card relative flex flex-col overflow-hidden p-2 text-left transition ${
                      isSelected ? 'border-accent ring-1 ring-accent' : 'hover:border-white/30'
                    } ${!sellable ? 'cursor-not-allowed opacity-45' : ''}`}
                  >
                    {it.exterior && (
                      <span className="absolute left-2 top-2 z-10 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white/80">
                        {EXTERIOR_SHORT[it.exterior] || it.exterior}
                      </span>
                    )}
                    <span
                      className={`absolute right-2 top-2 z-10 grid h-5 w-5 place-items-center rounded-full border text-[11px] ${
                        isSelected ? 'border-accent bg-accent text-ink' : 'border-line text-transparent'
                      }`}
                    >
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                    <div className="mt-3 flex aspect-[4/3] items-center justify-center">
                      {it.icon ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={it.icon} alt={it.name} className="max-h-full max-w-full object-contain" />
                      ) : (
                        <div className="h-16 w-16 rounded bg-white/5" />
                      )}
                    </div>
                    <div className="mt-2 truncate text-xs text-white/80">{it.name}</div>
                    <div className="mt-1">
                      {priced ? (
                        <>
                          <div className="text-sm font-semibold">{uzs(offer(it))}</div>
                          <div className="text-[11px] text-muted">{sellable ? '$' + offer(it).toFixed(2) : formatPrice(SELL_ITEM_MIN_UZS) + ' dan past: sotilmaydi'}</div>
                        </>
                      ) : (
                        <div className="text-sm font-semibold">{t('sell_price_unknown')}</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* O'NG: SAVATCHA / SO'ROV */}
        <aside className="card sticky top-20 flex w-full flex-col gap-5 p-5 lg:w-[340px]">
          <div className="flex items-center justify-between">
            <span className="label">{t('sell_selected')}</span>
            <span className="text-sm font-medium">{selectedItems.length}</span>
          </div>

          <div className="flex items-center justify-between border-y border-line py-3">
            <span className="label">{t('sell_total')}</span>
            <span className="text-right">
              <span className="block text-xl font-semibold">{uzs(total)}</span>
              <span className="block text-xs text-muted">${total.toFixed(2)}</span>
            </span>
          </div>

          <p className="-mt-1 text-[11px] leading-relaxed text-muted">{t('sell_note').replace('{pct}', String(payoutPct[payout] ?? 85))}</p>

          <div>
            <div className="label mb-2">{t('sell_payout_method')}</div>
            <div className="grid grid-cols-3 gap-2">
              {['balance', 'cards', 'crypto'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPayout(p)}
                  className={`rounded-xl border px-2 py-2 text-xs font-medium transition ${
                    payout === p ? 'border-accent text-white' : 'border-line text-muted hover:text-white'
                  }`}
                >
                  {t(`sell_${p}`)} <span className="opacity-60">{payoutPct[p] ?? ''}%</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={submit} className="flex flex-col gap-3">
            <p className={`text-[11px] ${selectedItems.length && tooSmall ? 'text-amber-300' : 'text-muted'}`}>Minimal sotish summasi: {formatPrice(SELL_MIN_UZS)}</p>
            {step === 'err' && <p className="text-[11px] text-red-400">{tradeErr ? "Trade-link noto'g'ri yoki boshqa akkauntniki. O'z akkauntingizdagi linkni qo'ying." : dup ? "Tanlangan skinlardan biriga ariza allaqachon yuborilgan. Holati savatdagi «Faol savdolar»da." : t('sell_error')}</p>}

            <div>
              <label htmlFor="sell-trade" className="label mb-2 block">Steam trade-linkingiz</label>
              <input id="sell-trade" value={tradeUrl} onChange={(e) => setTradeUrl(e.target.value)} placeholder="https://steamcommunity.com/tradeoffer/new/?partner=…&token=…" className="w-full rounded-xl border border-line bg-white/5 px-3 py-2.5 text-base outline-none sm:text-sm" />
              <a href="https://steamcommunity.com/my/tradeoffers/privacy#trade_offer_access_url" target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-[11px] text-accent hover:underline">Linkni qayerdan olaman?</a>
              <p className="text-[11px] leading-relaxed text-muted">Admin sizga Steam'da taklif yuboradi — siz faqat qabul qilasiz.</p>
            </div>

            <button
              type="submit"
              disabled={!selectedItems.length || tooSmall || !isValidTradeUrl(tradeUrl) || step === 'sending'}
              className="btn-primary w-full disabled:opacity-40"
            >
              {step === 'sending' ? t('sell_sending') : t('sell_submit')}
            </button>
          </form>
        </aside>
      </div>
    </section>
  );
}
