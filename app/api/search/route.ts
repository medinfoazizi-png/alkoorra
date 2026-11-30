import { NextRequest, NextResponse } from 'next/server';
import { searchAll } from '@/lib/data/football-service';

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') || '').slice(0, 80);
  const results = await searchAll(q);
  return NextResponse.json(results, {
    headers: {
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=30',
    },
  });
}
