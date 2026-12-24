import { NextResponse } from 'next/server';
import { giveawayEnabled, runAutoDraw } from '@/lib/giveawayBot';

export const dynamic = 'force-dynamic';

// Vercel Cron har 5 daqiqada chaqiradi. Parol talab qilinmaydi: admin belgilagan vaqt kelmaguncha hech narsa
// qilmaydi, vaqti kelganda esa faqat o'sha rejalashtirilgan g'olib tanlashni (bir marta) bajaradi.
export async function GET() {
  if (!giveawayEnabled()) return NextResponse.json({ ok: true, ran: false });
  try {
    return NextResponse.json({ ok: true, ran: await runAutoDraw() });
  } catch (e) {
    console.error('[giveaway/tick]', e?.message || e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
