import { NextRequest, NextResponse } from 'next/server';
import { getMatchesByDate } from '@/lib/data/football-service';
import { isValidIsoDate } from '@/lib/utils';
import { getMoroccoDateString } from '@/lib/time';

export async function GET(req: NextRequest) {
  const dateParam = req.nextUrl.searchParams.get('date');
  const date = isValidIsoDate(dateParam) ? dateParam : getMoroccoDateString();

  const data = await getMatchesByDate(date);
  return NextResponse.json(
    {
      ...data,
      _diagnostic: 'alkoorra-matches-route-v1',
    },
    {
      headers: {
        'X-AlKoorra-Route': 'app-api-matches',
        'Cache-Control':
          data.delayed || data.unavailable || data.error
            ? 'no-store'
            : 'public, s-maxage=30, stale-while-revalidate=15',
      },
    }
  );
}
