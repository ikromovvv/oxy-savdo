import { NextResponse } from 'next/server';
import { FALLBACK_RATES } from '@/lib/money';

export const revalidate = 43200; // 12 soat

// O'zbekiston Markaziy banki kurslari: 1 birlik = necha so'm
export async function GET() {
  const rates = { ...FALLBACK_RATES };
  try {
    const r = await fetch('https://cbu.uz/uz/arkhiv-kursov-valyut/json/', { next: { revalidate }, signal: AbortSignal.timeout(5000) });
    if (r.ok) {
      for (const c of await r.json()) {
        const v = Number(c.Rate) / Number(c.Nominal || 1);
        if (c.Ccy in rates && v > 0) rates[c.Ccy] = v;
      }
    }
  } catch {
    /* zaxira kurslar */
  }
  return NextResponse.json({ rates });
}
