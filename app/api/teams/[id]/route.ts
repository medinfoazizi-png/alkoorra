import { NextRequest, NextResponse } from 'next/server';
import { getTeamById } from '@/lib/data/football-service';
import { sanitizeSlug } from '@/lib/utils';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const teamData = await getTeamById(sanitizeSlug(id));
  if (!teamData) {
    return NextResponse.json({ error: 'Team not found' }, { status: 404 });
  }
  return NextResponse.json(teamData, {
    headers: {
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=300',
    },
  });
}
