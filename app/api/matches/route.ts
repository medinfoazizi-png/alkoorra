import { NextRequest, NextResponse } from 'next/server';
import { getMatchesByDate } from '@/lib/data/football-service';
import { isValidIsoDate } from '@/lib/utils';
import { getRiyadhDateString } from '@/lib/time';

export async function GET(req: NextRequest) {
  const dateParam = req.nextUrl.searchParams.get('date');
  const date = isValidIsoDate(dateParam) ? dateParam : getRiyadhDateString();

  const data = await getMatchesByDate(date);
  return NextResponse.json(data, {
    headers: {
      'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=15',
    },
  });
}
