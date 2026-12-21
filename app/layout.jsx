import './globals.css';
import { StoreProvider } from '@/components/StoreProvider';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import ScrollToTop from '@/components/ScrollToTop';
import TgWebApp from '@/components/TgWebApp';
import IntroLoader from '@/components/IntroLoader';
import Tracker from '@/components/Tracker';
import ChatWidget from '@/components/ChatWidget';
import Snow from '@/components/Snow';
import BalanceNudge from '@/components/BalanceNudge';
import PromoAd from '@/components/PromoAd';
import DealDock from '@/components/DealDock';
import UpdateNotice from '@/components/UpdateNotice';
import { organizationLd, websiteLd } from '@/lib/seo';
import DialogHost from '@/components/DialogHost';

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://oxy-savdo.vercel.app'
).replace(/\/+$/, '');

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'OXY SAVDO (OXY SHOP) — CS2 skinlar va gaming kovriklar',
    template: '%s · OXY SAVDO',
  },
  description:
    // "OXY SAVDO (OXY SHOP): CS2 skinlarini sotib oling va soting, professional gaming kovriklar. UZS'da to'lov (Payme, Click), avtomatik yetkazish.",
        "OXY SAVDO (OXY SHOP): CS2 skinlarini sotib oling va soting, professional gaming kovriklar. UZS'da narx, operator bilan chatda kelishuv, Steam trade orqali yetkazish.",
  keywords: [
    'oxy', 'oxyshop', 'oxy shop', 'oxysavdo', 'oxy savdo', 'oxystore', 'oxyship', 'oxy skin', 'oxy skinlar',
    'CS2 skin', 'CS2 skin sotib olish', 'CS2 skinlar narxi', 'skin savdo', 'skin sotish',
    'CS2 skin Uzbekistan', 'CS2 skin O\'zbekiston', 'CS2 скины Узбекистан', 'купить скины CS2',
    // 'gaming kovrik', 'mousepad', 'Payme', 'Click', 'OXY SAVDO', 'skin marketplace',
        'gaming kovrik', 'mousepad', 'OXY SAVDO', 'skin marketplace',
  ],
  category: 'games',
  formatDetection: { telephone: true, email: true, address: false },
  applicationName: 'OXY SAVDO',
  alternates: { canonical: './' }, // har sahifa o'z (query'siz) URL'ini canonical qiladi
  openGraph: {
    type: 'website',
    siteName: 'OXY SAVDO',
    locale: 'uz_UZ',
    url: SITE_URL,
    title: 'OXY SAVDO — CS2 skinlar va gaming kovriklar',
    description:
      "CS2 skinlarini sotib oling va soting. UZS'da to'lov, avtomatik yetkazish.",
  },
  twitter: {
    card: 'summary_large_image',
    title: 'OXY SAVDO — CS2 skinlar va gaming kovriklar',
    description: "CS2 skinlarini sotib oling va soting. UZS'da to'lov, avtomatik yetkazish.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="uz" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen font-sans antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([organizationLd(), websiteLd()]) }} />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(location.pathname.indexOf('/rozigrish/app')===0)document.documentElement.classList.add('no-intro','tg-mini');else if(sessionStorage.getItem('oxy:intro')==='1'||Date.now()-Number(localStorage.getItem('oxy:intro-seen')||0)<6048e5)document.documentElement.classList.add('no-intro')}catch(e){}",
          }}
        />
        <IntroLoader />
        <div className="grid-bg" aria-hidden="true" />
        <StoreProvider>
          <ScrollToTop />
          <Tracker />
          <TgWebApp />
          <div className="relative z-10">
            <Header />
            <main>{children}</main>
            <Footer />
          </div>
          <CartDrawer />
          <ChatWidget />
          <Snow />
          <BalanceNudge />
          <PromoAd />
          <DealDock />
          <UpdateNotice />
          <DialogHost />
        </StoreProvider>
      </body>
    </html>
  );
}
