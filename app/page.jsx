import HomeLanding from '@/components/HomeLanding';

// Bosh sahifa = landing (hero, mashhur skinlar, kategoriyalar). To'liq katalog — /skinlar.
export const metadata = {
  title: { absolute: "CS2 skinlar O'zbekistonda — so'mda sotib oling | OXY SAVDO (OXY SHOP)" },
  // description:
  //   "CS2 skinlarni so'mda sotib oling: pichoq, qo'lqop, AK-47, AWP va boshqalar. Payme va Click orqali to'lov, skin Steam trade orqali avtomatik yetkaziladi. Skinlaringizni ham tez sotishingiz mumkin. Купить скины CS2 в Узбекистане.",
  description:
    "CS2 skinlarni so'mda sotib oling: pichoq, qo'lqop, AK-47, AWP va boshqalar. Skin Steam trade orqali yetkaziladi. Skinlaringizni ham tez sotishingiz mumkin. Купить скины CS2 в Узбекистане.",
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    title: "CS2 skinlar O'zbekistonda — OXY SAVDO",
    // description: "CS2 skinlarni so'mda sotib oling. Payme va Click, Steam trade orqali avtomatik yetkazish.",
    description: "CS2 skinlarni so'mda sotib oling. Steam trade orqali yetkazish.",
  },
};

const FAQ = [
  [
    "CS2 skinni O'zbekistonda qanday sotib olaman?",
    // "OXY SAVDO'da skinni tanlang, Steam orqali kiring va trade havolangizni kiriting, so'mda Payme yoki Click bilan to'lang. Skin Steam trade orqali hisobingizga yuboriladi. Xorijiy karta kerak emas.",
    "OXY SAVDO'da skinni tanlang, Steam orqali kiring va trade havolangizni kiriting. Operator siz bilan bog'lanib to'lov tartibini aytadi, skin Steam trade orqali hisobingizga yuboriladi. Xorijiy karta kerak emas.",
  ],
  [
    "To'lov qanday amalga oshiriladi?",
    // "Narxlar so'mda. To'lov Payme yoki Click orqali, yoki sayt balansidan amalga oshiriladi.",
    "Narxlar so'mda. Buyurtmadan keyin operator siz bilan bog'lanib to'lov tartibini aytadi.",
  ],
  [
    'Skin qancha vaqtda yetkaziladi?',
    // "Skin to'lovdan keyin Steam trade orqali avtomatik yuboriladi. Steam trade taklifini qabul qilishingiz kerak.",
    "Skin to'lov tasdiqlangandan keyin Steam trade orqali operator tomonidan yuboriladi. Steam trade taklifini qabul qilishingiz kerak.",
  ],
  [
    "Skinlarimni sotsam bo'ladimi?",
    "Ha. \"Skin sotish\" sahifasida skinlaringizni tanlang, narxni ko'ring va operator bilan kelishib, pulni oling.",
  ],
  [
    "Skin narxlari qanday belgilanadi?",
    "Narxlar bozor narxiga asoslanadi va so'mga o'giriladi. Har bir skin sahifasida wear (FN, MW, FT...), rarity va narx ko'rsatilgan.",
  ],
];

const faqLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map(([q, a]) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
};

export default function Home() {
  return (
    <>
      <h1 className="sr-only">CS2 skinlarni so&apos;mda sotib oling — OXY SAVDO (OXY SHOP)</h1>
      <HomeLanding />
      <section className="container-site pb-16 pt-4" aria-labelledby="faq-h">
        <h2 id="faq-h" className="mb-4 text-xl font-extrabold tracking-tight sm:text-2xl">
          Ko&apos;p so&apos;raladigan savollar
        </h2>
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel/70">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group p-4 sm:p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {q}
                <span className="text-muted transition group-open:rotate-45" aria-hidden>+</span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
    </>
  );
}
