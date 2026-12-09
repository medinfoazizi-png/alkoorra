import { NextRequest, NextResponse } from 'next/server';
import {
  evaluateWatchEmbedResponse,
  getWatchServerById,
} from '@/lib/config/watch';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const serverParam = req.nextUrl.searchParams.get('server') || '1';
  const server = getWatchServerById(serverParam);

  if (!server) {
    return NextResponse.json(
      { ok: false, embeddable: false, reason: 'invalid_server' },
      { status: 400 },
    );
  }

  try {
    let response = await fetch(server.url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(5000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
    });

    if (response.status === 405 || response.status === 501) {
      response = await fetch(server.url, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(5000),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
      });
    }

    const evaluated = evaluateWatchEmbedResponse(
      response.status,
      response.headers,
      req.nextUrl.origin,
    );

    return NextResponse.json(
      {
        ok: true,
        embeddable: evaluated.embeddable,
        reason: evaluated.reason,
        status: evaluated.status,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    // Network timeouts from datacenter IPs should not prematurely block client browsers;
    // return uncertain so the browser still attempts loading while client fallback handles failures.
    return NextResponse.json(
      {
        ok: true,
        embeddable: true,
        reason: 'probe_skipped',
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
