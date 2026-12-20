export const dynamic = 'force-dynamic';

// Serverda hozir ishlayotgan versiya (ochiq sahifadagi bilan solishtiriladi)
export async function GET() {
  return Response.json({ id: process.env.NEXT_PUBLIC_BUILD_ID }, { headers: { 'Cache-Control': 'no-store' } });
}
