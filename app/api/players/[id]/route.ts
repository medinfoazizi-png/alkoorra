import { NextRequest, NextResponse } from 'next/server';
import { getPlayerById } from '@/lib/data/football-service';
import { sanitizeSlug } from '@/lib/utils';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const playerData = await getPlayerById(sanitizeSlug(id));
  if (!playerData) {
    return NextResponse.json({ error: 'Player not found' }, { status: 404 });
  }
  return NextResponse.json(playerData, {
    headers: {
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=300',
    },
  });
}
