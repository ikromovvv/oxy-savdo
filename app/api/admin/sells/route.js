import { NextResponse } from 'next/server';
import { canViewStats, currentAdmin, isAdmin } from '@/lib/adminAuth';
import { listSells, getSell, updateSell, deleteSells, SELL_STATUSES } from '@/lib/sellStore';
import { creditWallet, debitWallet } from '@/lib/walletStore';
import { frozenKey } from '@/lib/settle';
import { autoReply, SELL_STATUS_TEXT } from '@/lib/autoReply';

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
    const { id, status, note, credit, action } = await req.json();
    if (!id || (action !== 'release' && !SELL_STATUSES.includes(status))) return NextResponse.json({ error: 'invalid' }, { status: 400 });
    const sell = await getSell(String(id));
    if (!sell) return NextResponse.json({ error: 'not_found' }, { status: 404 });

    const by = currentAdmin()?.name || 'admin';

    // Muzlatilgan balansni haqiqiy balansga o'tkazish (savdo tugagach). Ikki qadam ham idempotent.
    if (action === 'release') {
      if (!sell.credited?.frozen || sell.released) return NextResponse.json({ error: 'not_frozen' }, { status: 400 });
      const amount = sell.credited.amount;
      const d = await debitWallet({ steamid: frozenKey(sell.steamid), amount, kind: 'release', ref: sell.id, key: `sellrel-out:${sell.id}`, note: 'Muzlatilgan balansdan chiqarildi' });
      if (!d?.ok) return NextResponse.json({ error: d?.error || 'release_failed' }, { status: 500 });
      const c = await creditWallet({ steamid: sell.steamid, amount, kind: 'release', ref: sell.id, key: `sellrel-in:${sell.id}`, note: `Skin sotuvi yakunlandi (${sell.items?.length || 0} ta)` });
      if (!c?.ok) return NextResponse.json({ error: c?.error || 'release_failed' }, { status: 500 });
      const updated = await updateSell(sell.id, { released: { at: Date.now(), amount, by } }, by);
      await autoReply({ steamid: sell.steamid, name: sell.name }, SELL_STATUS_TEXT.released(sell.id), 'status');
      return NextResponse.json({ ok: true, sell: updated });
    }

    // yopilgan ariza qayta ochilmaydi (rad etilganga pul tushib ketmasin)
    if (['paid', 'rejected'].includes(sell.status)) return NextResponse.json({ error: 'closed' }, { status: 400 });

    const patch = { status };
    if (typeof note === 'string') patch.note = note.slice(0, 500);

    if (credit && status === 'paid') {
      if (sell.payout !== 'balance') return NextResponse.json({ error: 'not_balance' }, { status: 400 });
      // Pul avval MUZLATILGAN balansga tushadi; admin "Muzdan chiqarish" bosganda haqiqiy balansga o'tadi.
      const r = await creditWallet({
        steamid: frozenKey(sell.steamid),
        amount: sell.sumUzs,
        kind: 'sell',
        ref: sell.id,
        key: `sell:${sell.id}`,
        note: `Skin sotildi (${sell.items?.length || 0} ta) — muzlatilgan`,
      });
      if (!r?.ok && r?.error !== 'duplicate') {
        return NextResponse.json({ error: r?.error || 'credit_failed' }, { status: 500 });
      }
      patch.credited = { at: Date.now(), amount: sell.sumUzs, by, frozen: true };
    }

    const updated = await updateSell(sell.id, patch, by);
    const note_ = status === 'paid' && patch.credited ? SELL_STATUS_TEXT.frozen : SELL_STATUS_TEXT[status];
    if (note_ && status !== sell.status) await autoReply({ steamid: sell.steamid, name: sell.name }, note_(sell.id), 'status');
    return NextResponse.json({ ok: true, sell: updated });
  } catch (e) {
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}

// DELETE /api/admin/sells  { ids: [] } — arizalarni butunlay o'chirish (faqat to'liq admin).
// Foydalanuvchiga hech qanday xabar yuborilmaydi; balansga tegilmaydi.
export async function DELETE(req) {
  if (!isAdmin()) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  try {
    const { ids } = await req.json();
    if (!Array.isArray(ids) || !ids.length || ids.length > 500) return NextResponse.json({ error: 'invalid' }, { status: 400 });
    return NextResponse.json({ ok: true, ...(await deleteSells(ids.map(String))) });
  } catch (e) {
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}
