import { NextRequest, NextResponse } from 'next/server';
import { getPlayerDetailResult } from '@/lib/data/football-service';
import { sanitizeSlug } from '@/lib/utils';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const res = await getPlayerDetailResult(sanitizeSlug(id));

  if (res.status === 'not_found') {
    return NextResponse.json({ error: 'Player not found' }, { status: 404 });
  }

  if (res.status === 'rate_limited') {
    return NextResponse.json(
      {
        error: res.error || 'Rate limit exceeded. Please try again shortly.',
        rateLimited: true,
        unavailable: true,
      },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store',
          'Retry-After': '15',
        },
      }
    );
  }

  if (res.status === 'unavailable' || !res.player) {
    return NextResponse.json(
      {
        error: res.error || 'Player data is temporarily unavailable.',
        unavailable: true,
      },
      {
        status: 503,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  return NextResponse.json(
    {
      player: res.player,
      team: res.team,
      recentMatches: res.recentMatches,
      source: res.source,
      delayed: res.delayed,
      rateLimited: res.rateLimited,
    },
    {
      headers: {
        'Cache-Control': res.delayed
          ? 'no-store'
          : 'public, s-maxage=3600, stale-while-revalidate=300',
      },
    }
  );
}
