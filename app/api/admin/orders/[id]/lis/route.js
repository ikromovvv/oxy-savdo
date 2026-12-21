import { NextResponse } from 'next/server';
import { currentFullAdmin } from '@/lib/adminAuth';
import { runWithLisKey } from '@/lib/lisContext';
import { preview, send } from '@/lib/lisOrderSend';
import { autoReply, STATUS_TEXT } from '@/lib/autoReply';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const reply = ({ status, ...r }) => NextResponse.json(r, { status: r.ok ? 200 : status || 400 });

// Har admin o'z LIS kaliti (balansi) bilan ishlaydi
async function run(fn) {
  const admin = currentFullAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  try {
    return await runWithLisKey(admin.lisKey, () => fn(admin));
  } catch (e) {
    console.error('[admin/orders/lis]', e.message);
    return NextResponse.json({ ok: false, error: e.message }, { status: 502 });
  }
}

export async function GET(req, { params }) {
  return run(async () => reply(await preview(params.id)));
}

export async function POST(req, { params }) {
  const body = await req.json().catch(() => ({}));
  return run(async (admin) => {
    const r = await send(params.id, body.expected, admin);
    if (r.ok && r.first && r.steamid) await autoReply({ steamid: String(r.steamid) }, STATUS_TEXT.sent(r.ref), 'status');
    return reply(r);
  });
}
