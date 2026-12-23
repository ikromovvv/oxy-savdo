import { Send } from '@/components/icons';

// Rozigrish sahifasi (eski havolalar ham shu yerga keladi): shart — faqat kanalga obuna.
export default function RozigrishClient({ botUsername, channel }) {
  const botHref = botUsername ? `https://t.me/${botUsername.replace(/^@/, '')}` : `https://t.me/${channel}`;
  return (
    <section className="container-site max-w-xl py-14">
      <span className="label">OXY / rozigrish</span>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Rozigrishda qatnashing</h1>
      <p className="mt-3 text-sm text-muted">
        <a className="text-white underline-offset-2 hover:underline" href={`https://t.me/${channel}`}>@{channel}</a> kanaliga
        obuna bo&apos;ling va botga <code>/start</code> yuboring. Boshqa shart yo&apos;q.
      </p>
      <a href={botHref} target="_blank" rel="noreferrer" className="btn-primary mt-6 inline-flex gap-2">
        <Send className="h-4 w-4" strokeWidth={2.25} /> Botni ochish
      </a>
    </section>
  );
}
