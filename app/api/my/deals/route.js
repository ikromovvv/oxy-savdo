import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySessionToken, SESSION_COOKIE } from '@/lib/session';
import { listOrders } from '@/lib/orderStore';
import { listSells } from '@/lib/sellStore';
import { withImages } from '@/lib/orderImages';
import { expireStale } from '@/lib/orderExpiry';

export const dynamic = 'force-dynamic';

const sellDeal = (s) => ({
  type: 'sell',
  id: s.id,
  ref: s.id,
  status: s.status,
  frozen: Boolean(s.credited?.frozen && !s.released),
  total: s.sumUzs,
  at: s.createdAt,
  items: (s.items || []).map((i) => ({ name: i.name, price: Math.round(i.offer * (s.usdUzs || 12700)), image: i.icon })),
});

// GET /api/my/deals — foydalanuvchining tugallanmagan savdolari (sotib olish va sotish), skin rasmlari bilan.
// ?id=S... — bitta sotish arizasi (yopilgan bo'lsa ham)
export async function GET(req) {
  const steamid = verifySessionToken(cookies().get(SESSION_COOKIE)?.value)?.steamid;
  if (!steamid) return NextResponse.json({ deals: [] }, { status: 401 });
  try {
    const id = new URL(req.url).searchParams.get('id');
    if (id) {
      const s = (await listSells()).find((x) => x.id === id && x.steamid === String(steamid));
      return NextResponse.json({ deal: s ? sellDeal(s) : null });
    }
    const [orders, sells] = await Promise.all([listOrders({ steamid: String(steamid) }), listSells()]);
    const buys = await Promise.all(
      (await Promise.all(orders.map(expireStale)))
        .filter((o) => !['done', 'cancelled', 'refunded'].includes(o.status) && !(o.items || []).some((i) => i.kind === 'deposit'))
        .slice(0, 5)
        .map(async (o) => ({
          type: 'buy',
          id: o.id,
          ref: o.ref,
          status: o.status,
          total: o.total,
          at: o.createdAt,
          items: (await withImages(o.items)).map((i) => ({ name: i.name, price: i.price * (i.qty || 1), image: i.image })),
        }))
    );
    const mine = sells
      // muzlatilgan balansga tushgani — tugagan savdo, faollar ro'yxatida turmaydi
      .filter((s) => s.steamid === String(steamid) && ['new', 'accepted'].includes(s.status))
      .slice(0, 5)
      .map(sellDeal);
    return NextResponse.json({ deals: [...buys, ...mine].sort((a, b) => b.at - a.at) });
  } catch (e) {
    console.error('[api/my/deals]', e.message);
    return NextResponse.json({ deals: [] }, { status: 500 });
  }
}
