'use client';

import { useStore } from '@/components/StoreProvider';
import Reveal from '@/components/Reveal';
import { ArrowRight } from '@/components/icons';
import { pick } from '@/lib/i18n';
import { CHARITY } from '@/lib/charity';
import { site } from '@/lib/site';

export default function CharityClient() {
  const { lang } = useStore();
  const L = pick(CHARITY, lang);
  return (
    <section className="container-site max-w-3xl py-14">
      <Reveal>
        <span className="label">OXY</span>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{L.label}</h1>
        <p className="mt-4 max-w-2xl text-muted">{L.sub}</p>
        <a href={site.telegram} target="_blank" rel="noreferrer" className="btn-primary mt-6 inline-flex">
          {L.btn} <ArrowRight className="h-4 w-4" />
        </a>
      </Reveal>
    </section>
  );
}
