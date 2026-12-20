import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/adminAuth';
import { resetAll, snapshot } from '@/lib/resetStore';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const forbidden = () => NextResponse.json({ error: 'forbidden' }, { status: 403 });

// GET — zaxira nusxa (faqat to'liq admin)
export async function GET() {
  if (!isAdmin()) return forbidden();
  try {
    return NextResponse.json(await snapshot(), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[admin/reset GET]', e.message);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}

// POST { confirm: 'TOZALASH' } — savdolar o'chadi, balanslar 0 bo'ladi
export async function POST(req) {
  if (!isAdmin()) return forbidden();
  const body = await req.json().catch(() => ({}));
  if (body.confirm !== 'TOZALASH') return NextResponse.json({ error: 'confirm_required' }, { status: 400 });
  try {
    await resetAll();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[admin/reset POST]', e.message);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}
