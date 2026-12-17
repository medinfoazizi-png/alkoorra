import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { NextRequest } from 'next/server';
import { getServerSecretStatus, getServerSecretValue } from '../lib/server/env';
import { GET as getSStatsDebugRoute } from '../app/api/debug/sstats/route';

const CF_CONTEXT_SYMBOL = Symbol.for('__cloudflare-context__');
const ORIG_FETCH = globalThis.fetch;
const ORIG_SSTATS_KEY = process.env.SSTATS_API_KEY;
const ORIG_DEBUG_SECRET = process.env.DEBUG_SECRET;

function clearCfContext() {
  const g = globalThis as Record<symbol, unknown>;
  try {
    delete g[CF_CONTEXT_SYMBOL];
  } catch {
    Object.defineProperty(g, CF_CONTEXT_SYMBOL, {
      value: undefined,
      configurable: true,
      writable: true,
    });
  }
}

function setCfContext(value: unknown) {
  Object.defineProperty(globalThis, CF_CONTEXT_SYMBOL, {
    value,
    configurable: true,
    writable: true,
  });
}

describe('Temporary SStats Connectivity Endpoint (/api/debug/sstats)', () => {
  beforeEach(() => {
    clearCfContext();
    delete process.env.SSTATS_API_KEY;
    delete process.env.DEBUG_SECRET;
  });

  afterEach(() => {
    globalThis.fetch = ORIG_FETCH;
    clearCfContext();
    if (ORIG_SSTATS_KEY === undefined) delete process.env.SSTATS_API_KEY;
    else process.env.SSTATS_API_KEY = ORIG_SSTATS_KEY;
    if (ORIG_DEBUG_SECRET === undefined) delete process.env.DEBUG_SECRET;
    else process.env.DEBUG_SECRET = ORIG_DEBUG_SECRET;
  });

  it('requires valid DEBUG_SECRET and returns Cache-Control: no-store on 401', async () => {
    setCfContext({
      env: {
        DEBUG_SECRET: 'debug-secret-value',
        SSTATS_API_KEY: 'sstats-secret-value',
      },
    });

    const missing = await getSStatsDebugRoute(
      new NextRequest('http://localhost/api/debug/sstats')
    );
    expect(missing.status).toBe(401);
    expect(missing.headers.get('cache-control')).toBe('no-store');

    const wrong = await getSStatsDebugRoute(
      new NextRequest('http://localhost/api/debug/sstats?secret=wrong')
    );
    expect(wrong.status).toBe(401);
    expect(wrong.headers.get('cache-control')).toBe('no-store');
  });

  it('returns unconfigured status without calling SStats when SSTATS_API_KEY is missing', async () => {
    setCfContext({
      env: {
        DEBUG_SECRET: 'debug-secret-value',
      },
    });

    let fetchCalled = false;
    globalThis.fetch = (async () => {
      fetchCalled = true;
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    const res = await getSStatsDebugRoute(
      new NextRequest('http://localhost/api/debug/sstats', {
        headers: { 'x-debug-secret': 'debug-secret-value' },
      })
    );

    expect(fetchCalled).toBe(false);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({
      configured: false,
      source: 'none',
      httpStatus: null,
      perMinute: null,
      perDay: null,
    });
  });

  it('reads SSTATS_API_KEY from Cloudflare Worker secret, strips raw response secrets, and returns only allowed fields', async () => {
    const cfSstatsKey = 'sstats-cf-worker-secret-xyz';
    const cfDebugSecret = 'debug-cf-secret-abc';

    setCfContext({
      env: {
        SSTATS_API_KEY: cfSstatsKey,
        DEBUG_SECRET: cfDebugSecret,
      },
    });

    expect(await getServerSecretValue('SSTATS_API_KEY')).toBe(cfSstatsKey);
    expect(await getServerSecretStatus('SSTATS_API_KEY')).toEqual({
      configured: true,
      source: 'cloudflare-worker-secret',
    });

    let calledUrl = '';
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      calledUrl = typeof input === 'string' ? input : input.toString();
      return new Response(
        JSON.stringify({
          status: 'OK',
          requestQuery: `/Account/Info?apikey=${cfSstatsKey}`,
          data: {
            userName: 'alkoorra-user',
            apiKey: cfSstatsKey,
            perMinute: { limit: 150, remaining: 149 },
            perDay: { limit: 10000, remaining: 9995 },
          },
          traceId: 'trace-123',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }) as typeof fetch;

    const res = await getSStatsDebugRoute(
      new NextRequest(`http://localhost/api/debug/sstats?secret=${cfDebugSecret}`)
    );

    expect(calledUrl).toBe(`https://api.sstats.net/Account/Info?apikey=${cfSstatsKey}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');

    const body = (await res.json()) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual([
      'configured',
      'httpStatus',
      'perDay',
      'perMinute',
      'source',
    ]);
    expect(body).toEqual({
      configured: true,
      source: 'cloudflare-worker-secret',
      httpStatus: 200,
      perMinute: { limit: 150, remaining: 149 },
      perDay: { limit: 10000, remaining: 9995 },
    });

    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain(cfSstatsKey);
    expect(serialized).not.toContain(cfDebugSecret);
    expect(serialized).not.toContain('apikey');
    expect(serialized).not.toContain('requestQuery');
    expect(serialized).not.toContain('alkoorra-user');
  });

  it('supports Secrets Store .get() bindings and handles upstream HTTP errors or network failures without leaking URLs', async () => {
    const storeKey = 'sstats-store-secret-777';
    setCfContext({
      env: {
        DEBUG_SECRET: 'debug-secret-value',
        SSTATS_API_KEY: {
          async get() {
            return storeKey;
          },
        },
      },
    });

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ message: `Invalid key ${storeKey}` }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;

    const unauthorizedUpstream = await getSStatsDebugRoute(
      new NextRequest('http://localhost/api/debug/sstats', {
        headers: { authorization: 'Bearer debug-secret-value' },
      })
    );

    expect(unauthorizedUpstream.status).toBe(200);
    expect(unauthorizedUpstream.headers.get('cache-control')).toBe('no-store');
    expect(await unauthorizedUpstream.json()).toEqual({
      configured: true,
      source: 'cloudflare-secrets-store',
      httpStatus: 401,
      perMinute: null,
      perDay: null,
    });

    globalThis.fetch = (async () => {
      throw new Error(`Fetch failed for https://api.sstats.net/Account/Info?apikey=${storeKey}`);
    }) as typeof fetch;

    const networkFailure = await getSStatsDebugRoute(
      new NextRequest('http://localhost/api/debug/sstats', {
        headers: { 'x-debug-secret': 'debug-secret-value' },
      })
    );

    expect(networkFailure.status).toBe(200);
    expect(networkFailure.headers.get('cache-control')).toBe('no-store');
    const networkBody = await networkFailure.json();
    expect(networkBody).toEqual({
      configured: true,
      source: 'cloudflare-secrets-store',
      httpStatus: null,
      perMinute: null,
      perDay: null,
    });
    expect(JSON.stringify(networkBody)).not.toContain(storeKey);
  });
});
