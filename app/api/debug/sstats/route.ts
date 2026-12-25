import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  getServerSecretStatus,
  getServerSecretValue,
  type ServerSecretSource,
} from '@/lib/server/env';

export const dynamic = 'force-dynamic';

const SSTATS_ACCOUNT_INFO_URL = 'https://api.sstats.net/Account/Info';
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

  return NextResponse.json(result, {
    status: 200,
    headers: NO_STORE_HEADERS,
  });
}
