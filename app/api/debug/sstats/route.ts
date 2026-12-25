import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  getServerSecretStatus,
  getServerSecretValue,
  type ServerSecretSource,
} from '@/lib/server/env';

export const dynamic = 'force-dynamic';

const SSTATS_ACCOUNT_INFO_URL = 'https://api.sstats.net/Account/Info';
const SSTATS_MATCHES_URL = 'https://api.sstats.net/Ls/List';
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;

interface SStatsLimitInfo {
  limit: number | null;
  remaining: number | null;
}

interface SStatsConnectivityResult {
  configured: boolean;
  source: ServerSecretSource;
  httpStatus: number | null;
  perMinute: SStatsLimitInfo | null;
  perDay: SStatsLimitInfo | null;
  matchesProbe: { httpStatus: number | null; durationMs: number; itemCount: number | null; error: string | null } | null;
}

function safeSecretMatch(provided: string | null, expected: string | null): boolean {
  if (!provided || !expected) return false;
  const providedHash = crypto.createHash('sha256').update(provided).digest();
  const expectedHash = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

function extractDebugSecret(req: NextRequest): string | null {
  const headerSecret = req.headers.get('x-debug-secret');
  if (headerSecret && headerSecret.length > 0) return headerSecret;

  const authHeader = req.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) return token;
  }

  return req.nextUrl.searchParams.get('secret');
}

function toFiniteNumberOrNull(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function sanitizeLimitInfo(raw: unknown): SStatsLimitInfo | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const limit = toFiniteNumberOrNull(record.limit);
  const remaining = toFiniteNumberOrNull(record.remaining);
  if (limit === null && remaining === null) return null;
  return { limit, remaining };
}

export async function GET(req: NextRequest) {
  const providedSecret = extractDebugSecret(req);
  const expectedSecret = await getServerSecretValue('DEBUG_SECRET');

  if (!safeSecretMatch(providedSecret, expectedSecret)) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const [secretStatus, apiKey] = await Promise.all([
    getServerSecretStatus('SSTATS_API_KEY'),
    getServerSecretValue('SSTATS_API_KEY'),
  ]);

  const result: SStatsConnectivityResult = {
    configured: secretStatus.configured,
    source: secretStatus.source,
    httpStatus: null,
    perMinute: null,
    perDay: null,
    matchesProbe: null,
  };

  if (!secretStatus.configured || !apiKey) {
    return NextResponse.json(result, {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  }

  try {
    const requestUrl = new URL(SSTATS_ACCOUNT_INFO_URL);
    requestUrl.searchParams.set('apikey', apiKey);

    const response = await fetch(requestUrl.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });

    result.httpStatus = response.status;

    if (response.ok) {
      const parsed = (await response.json()) as unknown;
      if (typeof parsed === 'object' && parsed !== null) {
        const body = parsed as Record<string, unknown>;
        const accountData =
          typeof body.data === 'object' && body.data !== null
            ? (body.data as Record<string, unknown>)
            : body;

        result.perMinute = sanitizeLimitInfo(accountData.perMinute);
        result.perDay = sanitizeLimitInfo(accountData.perDay);
      }
    }
  } catch {
    // Intentionally omit error details so request URLs or query parameters cannot leak
  }

  const matchesProbe = { httpStatus: null as number | null, durationMs: 0, itemCount: null as number | null, error: null as string | null };
  const matchesStartedAt = Date.now();
  try {
    const matchesUrl = new URL(SSTATS_MATCHES_URL);
    matchesUrl.searchParams.set('apikey', apiKey);
    matchesUrl.searchParams.set('Limit', '1');
    matchesUrl.searchParams.set('Date', new Date().toISOString().slice(0, 10));
    matchesUrl.searchParams.set('TimeZone', '0');
    const matchesResponse = await fetch(matchesUrl.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    });
    matchesProbe.httpStatus = matchesResponse.status;
    if (!matchesResponse.ok) {
      matchesProbe.error = `SStats returned HTTP ${matchesResponse.status}`;
    } else {
      const matchesBody = await matchesResponse.json() as unknown;
      const payload = typeof matchesBody === 'object' && matchesBody !== null && 'data' in matchesBody
        ? (matchesBody as Record<string, unknown>).data
        : matchesBody;
      matchesProbe.itemCount = Array.isArray(payload) ? payload.length : null;
      if (!Array.isArray(payload)) matchesProbe.error = 'Response was not a JSON array';
    }
  } catch (error) {
    matchesProbe.error = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
      ? 'Request timed out after 12 seconds'
      : 'Network or JSON response error';
  }
  matchesProbe.durationMs = Date.now() - matchesStartedAt;
  result.matchesProbe = matchesProbe;

  return NextResponse.json(result, {
    status: 200,
    headers: NO_STORE_HEADERS,
  });
}
