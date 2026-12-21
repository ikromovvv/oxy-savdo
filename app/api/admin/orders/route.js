import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/adminAuth';
import { listOrders } from '@/lib/orderStore';
import { expireStale } from '@/lib/orderExpiry';
import { activeProvider, fulfillmentConfigured } from '@/lib/fulfillment';

export const dynamic = 'force-dynamic';

// GET /api/admin/orders?status=  — barcha buyurtmalar (faqat admin)
export async function GET(req) {
  if (!isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || 'all';
  const fulfillment = searchParams.get('fulfillment'); // masalan 'error'

  try {
    let items = await Promise.all((await listOrders({ status })).map(expireStale));
    if (fulfillment) {
      items = items.filter((o) => (o.fulfillment?.status || 'none') === fulfillment);
    }
    return NextResponse.json({
      items,
      meta: { fulfillProvider: activeProvider(), fulfillConfigured: fulfillmentConfigured() },
    });
  } catch (e) {
    console.error('[api/admin/orders GET]', e.message);
    return NextResponse.json({ items: [], error: 'load_failed' }, { status: 200 });
  }
}
