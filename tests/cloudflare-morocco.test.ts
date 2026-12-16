import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { FOOTBALL_CONFIG } from '../lib/config/football';
import { getDictionary } from '../lib/i18n/dictionaries';
import { getServerSecretStatus, getServerSecretValue } from '../lib/server/env';
import {
  clearFootballCachesForTest,
  getDebugSnapshot,
  getMatchesByDate,
  mapApiFootballFixtures,
} from '../lib/data/football-service';
import {
  getMoroccoDateString,
  getMoroccoTime24,
  shiftMoroccoDate,
  toMoroccoIsoWithOffset,
} from '../lib/time';
import { formatDate, formatTime } from '../lib/format';
import { GET as getDebugRoute } from '../app/api/debug/route';

const CF_CONTEXT_SYMBOL = Symbol.for('__cloudflare-context__');
const ORIG_FETCH = globalThis.fetch;
const ORIG_API_KEY = process.env.API_FOOTBALL_KEY;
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

describe('Cloudflare Runtime Secrets & Morocco Timezone Standardization', () => {
  beforeEach(() => {
    clearFootballCachesForTest();
    clearCfContext();
    delete process.env.API_FOOTBALL_KEY;
    delete process.env.DEBUG_SECRET;
  });

  afterEach(() => {
    globalThis.fetch = ORIG_FETCH;
    clearCfContext();
    if (ORIG_API_KEY === undefined) delete process.env.API_FOOTBALL_KEY;
    else process.env.API_FOOTBALL_KEY = ORIG_API_KEY;
    if (ORIG_DEBUG_SECRET === undefined) delete process.env.DEBUG_SECRET;
    else process.env.DEBUG_SECRET = ORIG_DEBUG_SECRET;
    clearFootballCachesForTest();
  });

  it('reads standard Cloudflare Worker string secrets via getCloudflareContext without leaking values', async () => {
    const cfSecret = 'cf-worker-string-secret-999';
    const cfDebugSecret = 'cf-debug-secret-123';
    setCfContext({
      env: {
        API_FOOTBALL_KEY: cfSecret,
        DEBUG_SECRET: cfDebugSecret,
      },
    });

    expect(await getServerSecretValue('API_FOOTBALL_KEY')).toBe(cfSecret);
    expect(await getServerSecretStatus('API_FOOTBALL_KEY')).toEqual({
      configured: true,
      source: 'cloudflare-worker-secret',
    });

    let sentHeaderKey: string | null = null;
    let requestedUrl = '';
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      requestedUrl = typeof input === 'string' ? input : input.toString();
      const headers = new Headers(init?.headers);
      sentHeaderKey = headers.get('x-apisports-key');
      return new Response(JSON.stringify({ results: 0, errors: [], response: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;

    const fx = await getMatchesByDate('2026-12-15');
    expect(fx.unavailable).toBe(false);
    expect(sentHeaderKey).toBe(cfSecret);
    expect(requestedUrl).toContain('timezone=Africa%2FCasablanca');

    const snapshot = await getDebugSnapshot();
    expect(snapshot.apiKeyConfigured).toBe(true);
    expect(snapshot.apiKeySource).toBe('cloudflare-worker-secret');
    expect(snapshot.debugSecretConfigured).toBe(true);
    expect(snapshot.debugSecretSource).toBe('cloudflare-worker-secret');
    const serializedSnapshot = JSON.stringify(snapshot);
    expect(serializedSnapshot).not.toContain(cfSecret);
    expect(serializedSnapshot).not.toContain(cfDebugSecret);

    const unauthorized = await getDebugRoute(
      new NextRequest('http://localhost/api/debug?secret=wrong')
    );
    expect(unauthorized.status).toBe(401);

    const authorized = await getDebugRoute(
      new NextRequest(`http://localhost/api/debug?secret=${cfDebugSecret}`)
    );
    expect(authorized.status).toBe(200);
    const routeJson = (await authorized.json()) as { apiKeyConfigured?: boolean; apiKeySource?: string };
    expect(routeJson.apiKeyConfigured).toBe(true);
    expect(routeJson.apiKeySource).toBe('cloudflare-worker-secret');
    expect(JSON.stringify(routeJson)).not.toContain(cfSecret);
    expect(JSON.stringify(routeJson)).not.toContain(cfDebugSecret);
  });

  it('supports Cloudflare Secrets Store bindings via .get() and handles binding errors safely', async () => {
    const storeSecret = 'cf-secrets-store-key-888';
    setCfContext({
      env: {
        API_FOOTBALL_KEY: {
          async get() {
            return storeSecret;
          },
        },
        DEBUG_SECRET: {
          async get() {
            throw new Error('Secrets Store temporarily unreachable');
          },
        },
      },
    });

    expect(await getServerSecretValue('API_FOOTBALL_KEY')).toBe(storeSecret);
    expect(await getServerSecretStatus('API_FOOTBALL_KEY')).toEqual({
      configured: true,
      source: 'cloudflare-secrets-store',
    });

    // Broken Secrets Store binding must not throw
    expect(await getServerSecretValue('DEBUG_SECRET')).toBeNull();
    expect(await getServerSecretStatus('DEBUG_SECRET')).toEqual({
      configured: false,
      source: 'none',
    });

    const snapshot = await getDebugSnapshot();
    expect(snapshot.apiKeyConfigured).toBe(true);
    expect(snapshot.apiKeySource).toBe('cloudflare-secrets-store');
    expect(snapshot.debugSecretConfigured).toBe(false);
    expect(JSON.stringify(snapshot)).not.toContain(storeSecret);
  });

  it('falls back to process.env in local development/tests and handles missing or throwing runtime contexts', async () => {
    process.env.API_FOOTBALL_KEY = 'local-process-env-key';

    // 1) No Cloudflare context at all -> fallback to process.env
    expect(await getServerSecretValue('API_FOOTBALL_KEY')).toBe('local-process-env-key');
    expect(await getServerSecretStatus('API_FOOTBALL_KEY')).toEqual({
      configured: true,
      source: 'process-env',
    });

    // 2) Cloudflare context getter throws -> safe fallback to process.env
    Object.defineProperty(globalThis, CF_CONTEXT_SYMBOL, {
      get() {
        throw new Error('Simulated runtime context failure');
      },
      configurable: true,
    });
    expect(await getServerSecretValue('API_FOOTBALL_KEY')).toBe('local-process-env-key');
    expect(await getServerSecretStatus('API_FOOTBALL_KEY')).toEqual({
      configured: true,
      source: 'process-env',
    });

    // 3) Neither Cloudflare context nor process.env has the secret -> safe unconfigured state
    clearCfContext();
    delete process.env.API_FOOTBALL_KEY;
    expect(await getServerSecretValue('API_FOOTBALL_KEY')).toBeNull();
    expect(await getServerSecretStatus('API_FOOTBALL_KEY')).toEqual({
      configured: false,
      source: 'none',
    });

    const snapshot = await getDebugSnapshot();
    expect(snapshot.apiKeyConfigured).toBe(false);
    expect(snapshot.apiKeySource).toBe('none');
  });

  it('uses Africa/Casablanca canonically with localized Morocco time labels across ar, fr, and en', () => {
    expect(FOOTBALL_CONFIG.TIMEZONE).toBe('Africa/Casablanca');
    expect(getDictionary('ar').timezonePrefix).toBe('توقيت المغرب');
    expect(getDictionary('fr').timezonePrefix).toBe('Heure du Maroc');
    expect(getDictionary('en').timezonePrefix).toBe('Morocco time');
  });

  it('computes consecutive Yesterday / Today / Tomorrow calendar dates in Morocco time around midnight', () => {
    // Before Sept 20, 2026 (May 15, 2026 post-Ramadan): Morocco is GMT+01:00 across Bun, Node 22, and workerd
    const beforeMoroccoMidnight = '2026-05-15T21:19:49Z';
    const todayBefore = getMoroccoDateString(beforeMoroccoMidnight);
    expect(todayBefore).toBe('2026-05-15');
    expect(getMoroccoTime24(beforeMoroccoMidnight)).toBe('22:19');
    expect(shiftMoroccoDate(todayBefore, -1)).toBe('2026-05-14');
    expect(shiftMoroccoDate(todayBefore, 1)).toBe('2026-05-16');

    // 2026-05-15T23:30:00Z is 00:30:00 on May 16 in Morocco (GMT+01:00)
    const afterMoroccoMidnight = '2026-05-15T23:30:00Z';
    const todayAfter = getMoroccoDateString(afterMoroccoMidnight);
    expect(todayAfter).toBe('2026-05-16');
    expect(getMoroccoTime24(afterMoroccoMidnight)).toBe('00:30');
    expect(shiftMoroccoDate(todayAfter, -1)).toBe('2026-05-15');
    expect(shiftMoroccoDate(todayAfter, 1)).toBe('2026-05-17');

    // Month & leap-year boundaries stay strictly consecutive
    expect(shiftMoroccoDate('2026-03-31', 1)).toBe('2026-04-01');
    expect(shiftMoroccoDate('2026-04-01', -1)).toBe('2026-03-31');
    expect(shiftMoroccoDate('2026-09-30', 1)).toBe('2026-10-01');
    expect(shiftMoroccoDate('2026-10-01', -1)).toBe('2026-09-30');
    expect(shiftMoroccoDate('2028-02-28', 1)).toBe('2028-02-29');
    expect(shiftMoroccoDate('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('accurately handles historical Morocco Ramadan 2026 transitions and pre-September 20 GMT+01:00 rules', () => {
    // Ramadan 2026 start transition on 2026-02-15 at 02:00 UTC: +01:00 -> +00:00
    expect(toMoroccoIsoWithOffset('2026-02-15T01:59:59Z')).toBe('2026-02-15T02:59:59+01:00');
    expect(toMoroccoIsoWithOffset('2026-02-15T02:00:00Z')).toBe('2026-02-15T02:00:00+00:00');

    // During Ramadan 2026 (March 1, 2026): Morocco is GMT+00:00
    const ramadanLateUtc = '2026-03-01T23:30:00Z';
    expect(getMoroccoDateString(ramadanLateUtc)).toBe('2026-03-01');
    expect(getMoroccoTime24(ramadanLateUtc)).toBe('23:30');
    expect(formatTime(ramadanLateUtc, 'en')).toBe('23:30');
    expect(formatTime(ramadanLateUtc, 'ar')).toBe('11:30 م');
    expect(toMoroccoIsoWithOffset(ramadanLateUtc)).toBe('2026-03-01T23:30:00+00:00');
    expect(formatDate(ramadanLateUtc, 'en')).toContain('Mar 1');

    // Ramadan 2026 end transition on 2026-03-22 at 02:00 UTC: +00:00 -> +01:00
    expect(toMoroccoIsoWithOffset('2026-03-22T01:59:59Z')).toBe('2026-03-22T01:59:59+00:00');
    expect(toMoroccoIsoWithOffset('2026-03-22T02:00:00Z')).toBe('2026-03-22T03:00:00+01:00');

    // After Ramadan 2026 and before Sept 20, 2026 (April 1 & Sept 19, 2026): Morocco is GMT+01:00
    const postRamadanLateUtc = '2026-04-01T23:30:00Z';
    expect(getMoroccoDateString(postRamadanLateUtc)).toBe('2026-04-02');
    expect(getMoroccoTime24(postRamadanLateUtc)).toBe('00:30');
    expect(formatTime(postRamadanLateUtc, 'en')).toBe('00:30');
    expect(formatTime(postRamadanLateUtc, 'ar')).toBe('12:30 ص');
    expect(toMoroccoIsoWithOffset(postRamadanLateUtc)).toBe('2026-04-02T00:30:00+01:00');
    expect(formatDate(postRamadanLateUtc, 'en')).toContain('Apr 2');

    expect(toMoroccoIsoWithOffset('2026-09-19T23:30:00Z')).toBe('2026-09-20T00:30:00+01:00');
  });

  it('preserves original upstream kickoffIso while converting pre-September 20 display date/time near midnight', () => {
    const fixtures = mapApiFootballFixtures([
      {
        fixture: {
          id: 901,
          date: '2026-05-15T22:45:00+00:00', // 23:45 on May 15 in Morocco (GMT+01:00)
          status: { short: 'NS', elapsed: null },
        },
        league: { id: 200, name: 'Botola Pro', season: 2025 },
        teams: {
          home: { id: 1001, name: 'Raja CA' },
          away: { id: 1002, name: 'Wydad AC' },
        },
        goals: { home: null, away: null },
        score: {},
      },
      {
        fixture: {
          id: 902,
          date: '2026-05-15T23:15:00+00:00', // 00:15 on May 16 in Morocco (GMT+01:00)
          status: { short: 'NS', elapsed: null },
        },
        league: { id: 140, name: 'La Liga', season: 2025 },
        teams: {
          home: { id: 529, name: 'Barcelona' },
          away: { id: 541, name: 'Real Madrid' },
        },
        goals: { home: null, away: null },
        score: {},
      },
      {
        fixture: {
          id: 903,
          date: '2026-03-01T23:15:00+00:00', // 23:15 on Mar 1 in Morocco during Ramadan (GMT+00:00)
          status: { short: 'NS', elapsed: null },
        },
        league: { id: 39, name: 'Premier League', season: 2025 },
        teams: {
          home: { id: 42, name: 'Arsenal' },
          away: { id: 40, name: 'Liverpool' },
        },
        goals: { home: null, away: null },
        score: {},
      },
    ]);

    expect(fixtures).toHaveLength(3);

    const byId = new Map(fixtures.map((m) => [m.id, m]));
    const f901 = byId.get('af-901')!;
    expect(f901.kickoffIso).toBe('2026-05-15T22:45:00+00:00');
    expect(f901.date).toBe('2026-05-15');
    expect(f901.kickoffTime).toBe('23:45');
    expect(formatTime(f901.kickoffIso, 'en')).toBe('23:45');

    const f902 = byId.get('af-902')!;
    expect(f902.kickoffIso).toBe('2026-05-15T23:15:00+00:00');
    expect(f902.date).toBe('2026-05-16');
    expect(f902.kickoffTime).toBe('00:15');
    expect(formatTime(f902.kickoffIso, 'en')).toBe('00:15');

    const f903 = byId.get('af-903')!;
    expect(f903.kickoffIso).toBe('2026-03-01T23:15:00+00:00');
    expect(f903.date).toBe('2026-03-01');
    expect(f903.kickoffTime).toBe('23:15');
    expect(formatTime(f903.kickoffIso, 'en')).toBe('23:15');
  });

  it('enforces Morocco September 20, 2026 GMT+00:00 transition and December 15, 2026 GMT+00:00 regression in verified tzdb runtime', () => {
    const root = path.resolve(process.cwd());
    const esbuildBin = path.join(root, 'node_modules', '.bin', 'esbuild');

    const bundleModule = (entry: string): string => {
      const code = execFileSync(
        esbuildBin,
        [entry, '--bundle', '--platform=node', '--format=esm'],
        { cwd: root, encoding: 'utf8' }
      );
      return `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
    };

    const timeUrl = bundleModule('lib/time.ts');
    const formatUrl = bundleModule('lib/format.ts');
    const serviceUrl = bundleModule('lib/data/football-service.ts');

    const verificationScript = `
      import assert from 'node:assert/strict';
      const time = await import(${JSON.stringify(timeUrl)});
      const fmt = await import(${JSON.stringify(formatUrl)});
      const svc = await import(${JSON.stringify(serviceUrl)});

      // 1. Historical Ramadan & post-Ramadan rules before Sept 20, 2026 remain intact
      assert.equal(time.toMoroccoIsoWithOffset('2026-02-15T01:59:59Z'), '2026-02-15T02:59:59+01:00');
      assert.equal(time.toMoroccoIsoWithOffset('2026-02-15T02:00:00Z'), '2026-02-15T02:00:00+00:00');
      assert.equal(time.toMoroccoIsoWithOffset('2026-03-01T23:30:00Z'), '2026-03-01T23:30:00+00:00');
      assert.equal(time.toMoroccoIsoWithOffset('2026-03-22T01:59:59Z'), '2026-03-22T01:59:59+00:00');
      assert.equal(time.toMoroccoIsoWithOffset('2026-03-22T02:00:00Z'), '2026-03-22T03:00:00+01:00');
      assert.equal(time.toMoroccoIsoWithOffset('2026-04-01T23:30:00Z'), '2026-04-02T00:30:00+01:00');
      assert.equal(time.toMoroccoIsoWithOffset('2026-09-19T23:30:00Z'), '2026-09-20T00:30:00+01:00');

      // 2. Legal transition on September 20, 2026 at 01:00 UTC: GMT+01:00 -> GMT+00:00
      assert.equal(time.toMoroccoIsoWithOffset('2026-09-20T00:59:59Z'), '2026-09-20T01:59:59+01:00');
      assert.equal(time.toMoroccoIsoWithOffset('2026-09-20T01:00:00Z'), '2026-09-20T01:00:00+00:00');

      // 3. Post-September 20 dates (Nov 30, 2026) stay GMT+00:00
      assert.equal(time.toMoroccoIsoWithOffset('2026-11-30T18:15:00Z'), '2026-11-30T18:15:00+00:00');
      assert.equal(fmt.formatTime('2026-11-30T18:15:00Z', 'ar'), '06:15 م');
      assert.equal(fmt.formatTime('2026-11-30T18:15:00Z', 'en'), '18:15');

      // 4. Regression test for December 15, 2026: Morocco offset MUST be GMT+00:00
      assert.equal(time.toMoroccoIsoWithOffset('2026-12-15T12:00:00Z'), '2026-12-15T12:00:00+00:00');
      assert.equal(time.getMoroccoDateString('2026-12-15T21:19:49Z'), '2026-12-15');
      assert.equal(time.getMoroccoTime24('2026-12-15T21:19:49Z'), '21:19');
      assert.equal(time.getMoroccoDateString('2026-12-15T23:30:00Z'), '2026-12-15');
      assert.equal(time.getMoroccoTime24('2026-12-15T23:30:00Z'), '23:30');
      assert.equal(fmt.formatTime('2026-12-15T23:30:00Z', 'ar'), '11:30 م');
      assert.equal(time.toMoroccoIsoWithOffset('2026-12-15T23:30:00Z'), '2026-12-15T23:30:00+00:00');

      // 5. Fixture mapping on December 15, 2026 uses GMT+00:00 and never assumes +01:00
      const mapped = svc.mapApiFootballFixtures([
        {
          fixture: { id: 951, date: '2026-12-15T18:00:00+00:00', status: { short: 'NS', elapsed: null } },
          league: { id: 200, name: 'Botola Pro', season: 2026 },
          teams: { home: { id: 1001, name: 'Raja CA' }, away: { id: 1002, name: 'Wydad AC' } },
          goals: { home: null, away: null },
          score: {},
        },
        {
          fixture: { id: 952, date: '2026-12-15T23:15:00+00:00', status: { short: 'NS', elapsed: null } },
          league: { id: 140, name: 'La Liga', season: 2026 },
          teams: { home: { id: 529, name: 'Barcelona' }, away: { id: 541, name: 'Real Madrid' } },
          goals: { home: null, away: null },
          score: {},
        },
      ]);
      assert.equal(mapped.length, 2);
      assert.equal(mapped[0].date, '2026-12-15');
      assert.equal(mapped[0].kickoffTime, '18:00');
      assert.equal(mapped[0].kickoffIso, '2026-12-15T18:00:00+00:00');
      assert.equal(mapped[1].date, '2026-12-15');
      assert.equal(mapped[1].kickoffTime, '23:15');
      assert.equal(mapped[1].kickoffIso, '2026-12-15T23:15:00+00:00');
    `;

    // Execute against Node.js 22 (tzdata 2026e, matching Cloudflare workerd)
    execFileSync('node', ['--input-type=module', '-e', verificationScript], {
      cwd: root,
      stdio: 'pipe',
    });
  });
});
