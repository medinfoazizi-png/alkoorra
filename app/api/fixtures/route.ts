import { NextRequest, NextResponse } from 'next/server';
import { FOOTBALL_CONFIG } from '@/lib/config/football';
import { getMatchesByDate } from '@/lib/data/football-service';
import { getMoroccoDateString } from '@/lib/time';
import { isValidIsoDate } from '@/lib/utils';

export async function GET(req: NextRequest) {
  const dateParam = req.nextUrl.searchParams.get('date');
  const date = isValidIsoDate(dateParam) ? dateParam : getMoroccoDateString();

  const data = await getMatchesByDate(date);
  const maxAgeSeconds = Math.floor(FOOTBALL_CONFIG.CACHE_TTL.FIXTURES_BY_DATE_MS / 1000);

  return NextResponse.json(data, {
    headers: {
      'Cache-Control':
        data.delayed || data.unavailable || data.error
          ? 'no-store'
          : `public, s-maxage=${maxAgeSeconds}, stale-while-revalidate=60`,
    },
  });
}
