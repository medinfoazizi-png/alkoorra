import { NextRequest, NextResponse } from 'next/server';
import { getWatchServerById } from '@/lib/config/watch';

export const dynamic = 'force-dynamic';

function isFramingBlockedByHeaders(headers: Headers): boolean {
  const xFrameOptions = headers.get('x-frame-options')?.toLowerCase().trim() || '';
  if (xFrameOptions.includes('deny') || xFrameOptions.includes('sameorigin')) {
    return true;
  }

  const csp = headers.get('content-security-policy') || '';
  const frameAncestorsMatch = /frame-ancestors\s+([^;]+)/i.exec(csp);
  if (frameAncestorsMatch) {
    const sources = frameAncestorsMatch[1]
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    if (sources.includes("'none'")) {
      return true;
    }

    const allowsWildcard = sources.includes('*') || sources.includes('https:');
    const onlySelf = sources.length > 0 && sources.every((src) => src === "'self'");
    if (onlySelf && !allowsWildcard) {
      return true;
    }
  }

  return false;
}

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
        'User-Agent': 'Mozilla/5.0 (compatible; AlKoorraEmbedCheck/1.0)',
      },
    });

    if (response.status === 405 || response.status === 501) {
      response = await fetch(server.url, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(5000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AlKoorraEmbedCheck/1.0)',
        },
      });
    }

    if (isFramingBlockedByHeaders(response.headers)) {
      return NextResponse.json({
        ok: true,
        embeddable: false,
        reason: 'blocked_by_provider',
        status: response.status,
      });
    }

    if (response.status >= 404) {
      return NextResponse.json({
        ok: true,
        embeddable: false,
        reason: 'unreachable',
        status: response.status,
      });
    }

    return NextResponse.json({
      ok: true,
      embeddable: true,
      reason: 'ok',
      status: response.status,
    });
  } catch {
    // Network timeouts from datacenter IPs should not prematurely block client browsers;
    // return uncertain so the browser still attempts loading while client fallback handles failures.
    return NextResponse.json({
      ok: true,
      embeddable: true,
      reason: 'probe_skipped',
    });
  }
}
