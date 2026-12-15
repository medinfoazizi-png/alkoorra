import type { ApiErrorRecord, DataSource } from '@/lib/types';

export interface CacheEntry<T> {
  data: T;
  expiresAt: number;
  updatedAt: string;
  source: DataSource;
  endpoint: string;
  leagueId: number | null;
  season: number | null;
}

export interface QuotaState {
  remaining: number | null;
  limit: number | null;
  updatedAt: string | null;
}

export interface DiagnosticRecord {
  endpoint: string;
  leagueId: number | null;
  season: number | null;
  httpStatus: number | null;
  results: number;
  errors: string[];
  timestamp: string;
}

export interface ResolvedLeagueSeasons {
  leagueId: number;
  leagueName: string;
  countryName: string;
  availableSeasons: number[];
  activeSeason: number | null;
  source: DataSource;
  updatedAt: string;
  error?: string;
}

export interface SharedFootballStore {
  freshCache: Map<string, CacheEntry<unknown>>;
  staleCache: Map<string, CacheEntry<unknown>>;
  seasonCache: Map<number, { data: ResolvedLeagueSeasons; expiresAt: number }>;
  inFlightRequests: Map<string, Promise<unknown>>;
  todayLeagueCounts: Map<number, number>;
  quotaState: QuotaState;
  rateLimitUntilMs: number | null;
  lastApiErrors: ApiErrorRecord[];
  lastApiDiagnostics: DiagnosticRecord[];
}

const STORE_SYMBOL = Symbol.for('alkoorra.football.sharedStore.v1');
const EDGE_STALE_RETENTION_SECONDS = 86_400; // Keep verified API responses for stale fallback up to 24h; logical freshness still follows entry.expiresAt

function createStore(): SharedFootballStore {
  return {
    freshCache: new Map<string, CacheEntry<unknown>>(),
    staleCache: new Map<string, CacheEntry<unknown>>(),
    seasonCache: new Map<number, { data: ResolvedLeagueSeasons; expiresAt: number }>(),
    inFlightRequests: new Map<string, Promise<unknown>>(),
    todayLeagueCounts: new Map<number, number>(),
    quotaState: {
      remaining: null,
      limit: null,
      updatedAt: null,
    },
    rateLimitUntilMs: null,
    lastApiErrors: [],
    lastApiDiagnostics: [],
  };
}

/**
 * Anchors all football caches and rate-limit state on globalThis so separate
 * Next.js route bundles in dev/Node and Cloudflare Workers isolates share one store.
 */
export function getSharedFootballStore(): SharedFootballStore {
  const g = globalThis as Record<symbol, SharedFootballStore | undefined>;
  if (!g[STORE_SYMBOL]) {
    g[STORE_SYMBOL] = createStore();
  }
  return g[STORE_SYMBOL]!;
}

export function resetSharedFootballStore(): void {
  const store = getSharedFootballStore();
  store.freshCache.clear();
  store.staleCache.clear();
  store.seasonCache.clear();
  store.inFlightRequests.clear();
  store.todayLeagueCounts.clear();
  store.quotaState.remaining = null;
  store.quotaState.limit = null;
  store.quotaState.updatedAt = null;
  store.rateLimitUntilMs = null;
  store.lastApiErrors.length = 0;
  store.lastApiDiagnostics.length = 0;
}

interface CloudflareCacheStorage {
  default?: Cache;
}

function getEdgeCache(): Cache | null {
  try {
    const cacheStorage = (globalThis as unknown as { caches?: CloudflareCacheStorage }).caches;
    if (cacheStorage && cacheStorage.default && typeof cacheStorage.default.match === 'function') {
      return cacheStorage.default;
    }
  } catch {
    // Cache API not available in current runtime
  }
  return null;
}

function buildEdgeCacheRequest(key: string): Request {
  return new Request(`https://cache.alkoorra.internal/v1/${encodeURIComponent(key)}`, {
    method: 'GET',
  });
}

export async function readEdgeCache<T>(
  key: string,
  expected?: { endpoint?: string; leagueId?: number | null; season?: number | null }
): Promise<{ fresh: CacheEntry<T> | null; stale: CacheEntry<T> | null }> {
  const edgeCache = getEdgeCache();
  if (!edgeCache) {
    return { fresh: null, stale: null };
  }

  try {
    const matched = await edgeCache.match(buildEdgeCacheRequest(key));
    if (!matched) {
      return { fresh: null, stale: null };
    }

    const parsed = (await matched.json()) as { entry?: CacheEntry<T> };
    const entry = parsed?.entry;
    if (!entry || entry.source !== 'api-football') {
      return { fresh: null, stale: null };
    }

    if (expected) {
      if (expected.endpoint !== undefined && entry.endpoint !== expected.endpoint) {
        return { fresh: null, stale: null };
      }
      if (expected.leagueId !== undefined && entry.leagueId !== expected.leagueId) {
        return { fresh: null, stale: null };
      }
      if (expected.season !== undefined && entry.season !== expected.season) {
        return { fresh: null, stale: null };
      }
    }

    const store = getSharedFootballStore();
    store.staleCache.set(key, entry as CacheEntry<unknown>);

    if (Date.now() <= entry.expiresAt) {
      store.freshCache.set(key, entry as CacheEntry<unknown>);
      return { fresh: entry, stale: entry };
    }

    return { fresh: null, stale: entry };
  } catch {
    return { fresh: null, stale: null };
  }
}

export async function writeEdgeCache<T>(
  key: string,
  entry: CacheEntry<T>,
  ttlMs: number
): Promise<void> {
  if (entry.source !== 'api-football') return;
  const edgeCache = getEdgeCache();
  if (!edgeCache) return;

  try {
    const ttlSeconds = Math.max(Math.ceil(ttlMs / 1000), EDGE_STALE_RETENTION_SECONDS);
    const response = new Response(JSON.stringify({ entry }), {
      status: 200,
      headers: {
        'content-type': 'application/json',
        'cache-control': `public, max-age=${ttlSeconds}`,
      },
    });
    await edgeCache.put(buildEdgeCacheRequest(key), response);
  } catch {
    // Never fail live request flow if edge cache write fails
  }
}

export function dedupeInFlight<T>(key: string, factory: () => Promise<T>): Promise<T> {
  const store = getSharedFootballStore();
  const existing = store.inFlightRequests.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }

  const promise = factory().finally(() => {
    store.inFlightRequests.delete(key);
  });
  store.inFlightRequests.set(key, promise);
  return promise;
}
