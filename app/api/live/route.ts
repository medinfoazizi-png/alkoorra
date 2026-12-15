import { NextResponse } from 'next/server';
import { FOOTBALL_CONFIG } from '@/lib/config/football';
import { getLiveMatches } from '@/lib/data/football-service';

export async function GET() {
  const data = await getLiveMatches();
  const maxAgeSeconds = Math.floor(FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS / 1000);

  return NextResponse.json(data, {
    headers: {
      'Cache-Control':
        data.delayed || data.unavailable || data.error || data.pollingPaused
          ? 'no-store'
          : `public, s-maxage=${maxAgeSeconds}, stale-while-revalidate=30`,
    },
  });
}
