import { NextRequest, NextResponse } from 'next/server';
import { FOOTBALL_CONFIG } from '@/lib/config/football';
import { getLeagueStandings } from '@/lib/data/football-service';
import { LEAGUES } from '@/lib/data/leagues';
import type { CompetitionSlug } from '@/lib/types';

export async function GET(req: NextRequest) {
  const rawSlug = req.nextUrl.searchParams.get('league') || 'botola-pro';
  const validSlugs = new Set<string>(LEAGUES.map((l) => l.slug));
  const leagueSlug: CompetitionSlug = validSlugs.has(rawSlug)
    ? (rawSlug as CompetitionSlug)
    : 'botola-pro';

  const data = await getLeagueStandings(leagueSlug);
  const maxAgeSeconds = Math.floor(FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS / 1000);

  return NextResponse.json(data, {
    headers: {
      'Cache-Control':
        data.delayed || data.unavailable || data.error
          ? 'no-store'
          : `public, s-maxage=${maxAgeSeconds}, stale-while-revalidate=300`,
    },
  });
}
