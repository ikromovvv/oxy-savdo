import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createOrder, setPayment, updateOrder } from '@/lib/orderStore';
import { createPayment } from '@/lib/payments';
import { limitOr429 } from '@/lib/rateLimit';
import { verifySessionToken, SESSION_COOKIE } from '@/lib/session';
import { payOrderWithWallet } from '@/lib/settle';

export const dynamic = 'force-dynamic';
export const maxDuration = 30; // yetkazish (waitUntil) javobdan keyin ham tugashi uchun

// POST /api/orders — savatdan yangi buyurtma yaratadi (ochiq)
export async function POST(req) {
  const limited = await limitOr429(req, 'orders', { limit: 12, windowSec: 300 });
  if (limited) return limited;

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Noto\'g\'ri so\'rov' }, { status: 400 });
  }

  // XAVFSIZLIK: Steam ma'lumotini client'dan OLMAYMIZ — imzolangan sessiyadan olamiz.
  const session = verifySessionToken(cookies().get(SESSION_COOKIE)?.value);
  body.steam = session?.steamid
    ? { steamid: session.steamid, name: session.name || '', profileUrl: session.profileUrl || '' }
    : null;

  // Sotib olish uchun Steam orqali kirish majburiy
  if (!session?.steamid) {
    return NextResponse.json(
      { ok: false, error: "Sotib olish uchun Steam orqali kiring", code: 'steam_required' },
      { status: 401 }
    );
  }

  try {
    const result = await createOrder(body);
    if (result.error) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }

    // Balansdan to'lash: narx serverda hisoblangan (result.order.total), balans
    // atomik yechiladi. Balans yetmasa buyurtma bekor qilinadi (osilib qolmaydi).
    if (body.payWith === 'balance') {
      const paid = await payOrderWithWallet(result.order);
      if (!paid.ok) {
        await updateOrder(result.order.id, {
          status: 'cancelled',
          by: 'system',
          note: `Balansdan to'lanmadi: ${paid.error}`,
        }).catch(() => {});
        return NextResponse.json(
          { ok: false, error: paid.error, balance: paid.balance ?? null },
          { status: 402 }
        );
      }
      const o = result.order;
      return NextResponse.json(
        {
          ok: true,
          order: { id: o.id, ref: o.ref, status: 'paid', total: o.total, createdAt: o.createdAt },
          payUrl: null,
          provider: 'wallet',
          paid: true,
          balance: paid.balance,
        },
        { status: 201 }
      );
    }

    // to'lov provayderi faol bo'lsa — to'lov linkini yaratamiz
    let payUrl = null;
    let provider = 'manual';
    try {
      const origin = new URL(req.url).origin;
      const pay = createPayment(result.order, origin);
      provider = pay.provider;
      payUrl = pay.payUrl;
      if (provider !== 'manual') {
        await setPayment(result.order.id, { provider, status: 'pending' });
        // buyurtma "to'lov kutilmoqda" holatiga o'tadi
        await updateOrder(result.order.id, {
          status: 'pending',
          by: 'system',
          note: `${provider} to'lov havolasi yaratildi`,
        });
      }
    } catch (e) {
      console.error('[api/orders] payment init xato:', e.message);
    }

    const { id, ref, status, total, createdAt } = result.order;
    return NextResponse.json(
      { ok: true, order: { id, ref, status, total, createdAt }, payUrl, provider },
      { status: 201 }
    );
  } catch (e) {
    console.error('[api/orders POST]', e.message);
    return NextResponse.json({ ok: false, error: 'save_failed' }, { status: 500 });
  }
}
