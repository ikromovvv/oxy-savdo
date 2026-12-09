import CharityClient from './client';

export const metadata = {
  title: 'Hayriya fondi',
  description: "OXY SAVDO hayriya fondi: hayriya va ijtimoiy yordam masalalari bo'yicha murojaat.",
  alternates: { canonical: '/hayriya' },
  openGraph: { type: 'website', url: '/hayriya', title: 'Hayriya fondi · OXY SAVDO' },
};

export default function Page() {
  return <CharityClient />;
}
