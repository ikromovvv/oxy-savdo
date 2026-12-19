import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/adminAuth';
import { listReviews, moderateReview } from '@/lib/reviewStore';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  return NextResponse.json({ reviews: await listReviews() });
}

export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { id, action } = await req.json().catch(() => ({}));
  if (!id || !['approve', 'hide', 'delete'].includes(action)) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  return NextResponse.json({ reviews: await moderateReview(String(id), action) });
}
