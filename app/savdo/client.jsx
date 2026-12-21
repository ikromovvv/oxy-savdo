'use client';

// Savdo oynasi: bosqichlar, holat, o'tgan vaqt, tafsilotlar va yonida admin bilan chat.
import ReviewForm, { useReviewed } from '@/components/ReviewForm';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import ChatWidget from '@/components/ChatWidget';
import { useBotInfo } from '@/components/BotInfo';
import DealThumb from '@/components/DealThumb';
import { formatPrice } from '@/lib/products';
import { useStore } from '@/components/StoreProvider';
import { clock, dealTitle, readDeal, useDeal } from '@/lib/deal';

const STEPS = { buy: ['Savdoni tasdiqlash', "To'lov", 'Yakunlash'], sell: ['Savdoni tasdiqlash', "To'lovni olish", 'Yakunlash'] };

export default function DealClient() {
  useStore(); // til o'zgarsa narx qo'shimchasi yangilansin
  const [target, setTarget] = useState(undefined);

  useEffect(() => {
    const saved = readDeal();
    const q = new URLSearchParams(window.location.search);
    const id = q.get('id');
    if (id && saved?.id !== id) return setTarget({ type: q.get('type') === 'sell' ? 'sell' : 'buy', id });
    if (saved) return setTarget(saved);
    // brauzerda yozuv yo'q — serverdagi eng oxirgi tugallanmagan savdo
    fetch('/api/my/deals', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setTarget(d.deals?.[0] ? { type: d.deals[0].type, id: d.deals[0].id } : null))
      .catch(() => setTarget(null));
  }, []);

  const { deal, status, stage, cancelled, expired, timer, waiting, items, total, ref } = useDeal(target === undefined ? null : target);
  const reviewed = useReviewed();
  const adminTrade = useBotInfo()?.tradeUrl;

  if (target === undefined) return <div className="container-site py-24" />;
  if (!deal) {
    return (
      <div className="container-site py-24 text-center">
        <p className="text-muted">Faol savdo yo'q.</p>
        <Link href="/buyurtmalarim" className="btn-primary mt-5 inline-flex">Buyurtmalarim</Link>
      </div>
    );
  }

  const sell = deal.type === 'sell';
  const running = stage < 3 && !cancelled;

  return (
    <section className="container-site py-8">
      <h1 className="text-2xl font-bold uppercase tracking-tight">{sell ? 'Skin sotish' : 'Skin sotib olish'}</h1>

      <ol className="mt-5 grid grid-cols-3 gap-3">
        {STEPS[sell ? 'sell' : 'buy'].map((s, i) => (
          <li key={s} className="text-xs">
            <div className={`h-1 rounded-full ${cancelled ? 'bg-rose-500/40' : i < stage ? 'bg-emerald-400' : i === stage ? 'animate-pulse bg-accent' : 'bg-white/10'}`} />
            <div className={`mt-2 ${i <= stage ? 'text-white' : 'text-muted'}`}>{i + 1}. {s}</div>
          </li>
        ))}
      </ol>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="card self-start p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-3 text-lg font-semibold">
              {running && <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-accent" />}
              {dealTitle(status)}
            </h2>
            {running && <span className="rounded-2xl bg-white/5 px-5 py-2 font-mono text-2xl font-bold tabular-nums" title={waiting ? 'Qolgan vaqt' : "O'tgan vaqt"}>{clock(timer)}</span>}
          </div>

          <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm leading-relaxed text-amber-200">
            {!sell && status === 'sent' ? 'Skin yuborildi. Steam trade takliflaringizni tekshiring. Qabul qilishdan oldin skin nomini solishtiring.'
              : !sell && status === 'done' ? 'Savdo yakunlandi. Ishonchingiz uchun rahmat!'
              : !sell && status === 'paid' ? "To'lov qabul qilindi. Admin skinni tayyorlayapti."
              : expired ? "10 daqiqada tasdiqlanmagani uchun savdo bekor bo'ldi. Pul o'tkazgan bo'lsangiz, admin chatga yozing."
              : cancelled ? 'Savdo bekor qilindi. Savol bo\'lsa, admin chatga yozing.'
              : sell && status === 'accepted' ? "Skiningiz qabul qilindi. Admin to'lovni o'tkazadi."
              : sell && status === 'frozen' ? "Pul muzlatilgan balansingizda. Savdo tugagach haqiqiy balansga o'tadi."
              : sell && status === 'done' ? "To'lov o'tkazildi. Ishonchingiz uchun rahmat!"
              : <>{sell ? 'Arizangiz adminga yuborildi.' : 'Buyurtmangiz adminga yuborildi.'} Ishonchingiz uchun rahmat!{' '}
            {sell ? (adminTrade ? 'Skinni faqat pastdagi tugma orqali yuboring.' : 'Admin chatda javob bermaguncha hech kimga skin yubormang.') : "To'lov tartibini admin chatda yozadi — boshqa odamga pul o'tkazmang."}</>}
          </p>

          {sell && status === 'new' && adminTrade && (
            <div className="mt-4">
              <a href={adminTrade} target="_blank" rel="noreferrer" className="btn-primary w-full">Skinni adminga yuborish</a>
              <p className="mt-2 text-xs text-muted">Steam oynasida o'z inventaringizdan pastdagi skin(lar)ni tanlab, taklifni yuboring.</p>
            </div>
          )}

          <dl className="mt-5 space-y-2 text-sm">
            {ref && <div className="flex justify-between gap-4"><dt className="text-muted">Savdo raqami</dt><dd className="font-mono font-semibold">{ref}</dd></div>}
            {total > 0 && <div className="flex justify-between gap-4"><dt className="text-muted">Savdo summasi</dt><dd className="font-semibold">{formatPrice(total)}</dd></div>}
          </dl>

          {stage === 3 && !cancelled && reviewed === false && (
            <div className="mt-4 rounded-2xl border border-emerald-400/30 bg-emerald-400/[0.07] p-4">
              <h3 className="mb-2 text-sm font-semibold">Savdo qanday o'tdi? Sharh qoldiring</h3>
              <ReviewForm next="/savdo" />
            </div>
          )}

          {items.length > 0 && (
            <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
              {items.map((it, i) => (
                <li key={i} className="flex items-center gap-3 py-2.5">
                  <DealThumb src={it.image} className="h-14 w-20" />
                  <span className="min-w-0 flex-1 truncate">{it.name}</span>
                  <span className="flex-none text-muted">{formatPrice(it.price)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <ChatWidget embedded />
      </div>
    </section>
  );
}
