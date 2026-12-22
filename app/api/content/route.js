import { NextResponse } from 'next/server';
import { CONTENT } from '@/lib/content';
import { readDoc } from '@/lib/jsonStore';
import { listBotAdmins } from '@/lib/botAdmins';

export const dynamic = 'force-dynamic';

// GET /api/content?key=earn|ad — data: null bo'lsa sayt standart matnni ko'rsatadi
export async function GET(req) {
  const key = new URL(req.url).searchParams.get('key');
  if (!Object.hasOwn(CONTENT, key || '')) return NextResponse.json({ data: null }, { status: 400 });
  const data = await readDoc(`content:${key}`, null);
  if (key !== 'tgbot') return NextResponse.json({ data });
  // botda qo'shilgan adminlar alohida beriladi (panel ro'yxatiga aralashib saqlanib qolmasin)
  // eski yozuvda qolgan ortiqcha maydonlar (masalan trade-link) ochiq API orqali chiqmasin
  return NextResponse.json({ data: data && CONTENT.tgbot(data), botAdmins: (await listBotAdmins()).filter((a) => a.username) });
}
