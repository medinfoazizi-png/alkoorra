import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDebugSnapshot } from '@/lib/data/football-service';
import { getServerSecretValue } from '@/lib/server/env';

function safeSecretMatch(provided: string | null, expected: string | null): boolean {
  if (!provided || !expected) return false;
  const providedHash = crypto.createHash('sha256').update(provided).digest();
  const expectedHash = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

export async function GET(req: NextRequest) {
  const providedSecret = req.nextUrl.searchParams.get('secret');
  const expectedSecret = await getServerSecretValue('DEBUG_SECRET');

  if (!safeSecretMatch(providedSecret, expectedSecret)) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      {
        status: 401,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  }

  return NextResponse.json(await getDebugSnapshot(), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
