import { NextRequest, NextResponse } from 'next/server';
import { getMatchById } from '@/lib/data/football-service';
import { sanitizeSlug } from '@/lib/utils';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const safeId = sanitizeSlug(id);
  const match = await getMatchById(safeId);

  if (!match) {
    return NextResponse.json({ error: 'Match not found' }, { status: 404 });
  }

  return NextResponse.json(
    { match },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=15',
      },
    }
  );
}
