import HomeLanding from '@/components/HomeLanding';

// Bosh sahifa = landing (hero, mashhur skinlar, kategoriyalar). To'liq katalog — /skinlar.
export const metadata = {
  alternates: { canonical: '/' },
};

export default function Home() {
  return (
    <>
      <h1 className="sr-only">CS2 skinlarni so&apos;mda sotib oling — OXY SAVDO</h1>
      <HomeLanding />
    </>
  );
}
