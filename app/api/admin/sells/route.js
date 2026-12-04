import { NextResponse } from 'next/server';
import { canViewStats, currentAdmin, isAdmin } from '@/lib/adminAuth';
import { listSells, getSell, updateSell, SELL_STATUSES } from '@/lib/sellStore';
import { creditWallet } from '@/lib/walletStore';

export const dynamic = 'force-dynamic';

// GET /api/admin/sells — skin sotish arizalari (to'liq admin ham, stats-akkaunt ham ko'radi)
export async function GET() {
  if (!canViewStats()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const sells = await listSells();
    return NextResponse.json({ sells, canEdit: isAdmin() });
  } catch (e) {
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}

// PATCH /api/admin/sells  { id, status, note?, credit? }
// Faqat to'liq admin. credit=true + status 'paid' + balans usuli -> summa so'mda balansga tushadi
// (kalit "sell:<id>", ikki marta tushmaydi).
export async function PATCH(req) {
  if (!isAdmin()) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  try {
    const { id, status, note, credit } = await req.json();
    if (!id || !SELL_STATUSES.includes(status)) return NextResponse.json({ error: 'invalid' }, { status: 400 });
    const sell = await getSell(String(id));
    if (!sell) return NextResponse.json({ error: 'not_found' }, { status: 404 });

    const by = currentAdmin()?.name || 'admin';
    const patch = { status };
    if (typeof note === 'string') patch.note = note.slice(0, 500);

    if (credit && status === 'paid') {
      if (sell.payout !== 'balance') return NextResponse.json({ error: 'not_balance' }, { status: 400 });
      const r = await creditWallet({
        steamid: sell.steamid,
        amount: sell.sumUzs,
        kind: 'sell',
        ref: sell.id,
        key: `sell:${sell.id}`,
        note: `Skin sotildi (${sell.items?.length || 0} ta)`,
      });
      if (!r?.ok && r?.error !== 'duplicate') {
        return NextResponse.json({ error: r?.error || 'credit_failed' }, { status: 500 });
      }
      patch.credited = { at: Date.now(), amount: sell.sumUzs, by };
    }

    const updated = await updateSell(sell.id, patch, by);
    return NextResponse.json({ ok: true, sell: updated });
  } catch (e) {
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}
