import { FOOTBALL_CONFIG } from '@/lib/config/football';
import type {
  ApiErrorRecord,
  CompetitionSlug,
  LeagueInfo,
  Match,
  PlayerProfile,
  SearchResults,
  StandingsRow,
  TeamSummary,
  TopScorer,
} from '@/lib/types';
import {
  compareByRiyadhKickoff,
  getRiyadhDateString,
  getRiyadhTime24,
  isMatchInLiveWindow,
  shiftRiyadhDate,
  toRiyadhIsoWithOffset,
  toRiyadhTime,
} from '@/lib/time';
import { getAllArticles } from './articles';
import { translateTeamName } from './team-translations';
import {
  LEAGUES,
  MOCK_STANDINGS,
  MOCK_TOP_SCORERS,
  PLAYERS,
  TEAMS,
  generateMatchesForDate,
} from './mock-football';

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
  updatedAt: string;
  source: 'api-football' | 'cache' | 'demo';
}

interface QuotaState {
  remaining: number | null;
  limit: number | null;
  updatedAt: string | null;
}

interface LeagueCoverageState {
  id: number;
  slug: CompetitionSlug;
  name: string;
  currentSeason: number | null;
  seasonSource: 'api-football' | 'fallback' | 'none';
  seasonUpdatedAt: string | null;
  fixturesCountToday: number;
  standingsCached: boolean;
}

interface ApiFootballEnvelope<T> {
  errors?: unknown;
  results?: number;
  response?: T;
}

// Shared in-memory caches across all visitors on the server
const freshCache = new Map<string, CacheEntry<unknown>>();
const staleCache = new Map<string, CacheEntry<unknown>>();
const seasonCache = new Map<number, { season: number; expiresAt: number; updatedAt: string }>();

const quotaState: QuotaState = {
  remaining: null,
  limit: null,
  updatedAt: null,
};

const lastApiErrors: ApiErrorRecord[] = [];
const todayLeagueCounts = new Map<number, number>();
let planMaxSeason: number | null = null;

const LEAGUE_ID_TO_SLUG = new Map<number, CompetitionSlug>(
  LEAGUES.map((l) => [l.id, l.slug])
);

function getCached<T>(key: string): CacheEntry<T> | null {
  const entry = freshCache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    freshCache.delete(key);
    return null;
  }
  return entry;
}

function getStaleCached<T>(key: string): CacheEntry<T> | null {
  return (staleCache.get(key) as CacheEntry<T> | undefined) ?? null;
}

function setCached<T>(
  key: string,
  data: T,
  ttlMs: number,
  source: CacheEntry<T>['source']
) {
  const entry: CacheEntry<T> = {
    data,
    expiresAt: Date.now() + ttlMs,
    updatedAt: new Date().toISOString(),
    source,
  };
  freshCache.set(key, entry);
  // Keep last real API response in staleCache for delayed-cache fallback
  if (source === 'api-football') {
    staleCache.set(key, entry);
  }
}

function extractApiErrors(errors: unknown): string[] {
  if (!errors) return [];
  if (Array.isArray(errors)) {
    return errors
      .map((item) => (typeof item === 'string' ? item : JSON.stringify(item)))
      .filter(Boolean);
  }
  if (typeof errors === 'object') {
    return Object.entries(errors as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
      .filter(Boolean);
  }
  if (typeof errors === 'string' && errors.trim()) {
    return [errors.trim()];
  }
  return [];
}

function extractAllowedMaxSeason(errors: string[]): number | null {
  for (const err of errors) {
    const rangeMatch = err.match(/from\s+(\d{4})\s+to\s+(\d{4})/i);
    if (rangeMatch) {
      const maxYear = Number.parseInt(rangeMatch[2], 10);
      if (maxYear >= 2000 && maxYear <= 2100) return maxYear;
    }
    const singleMatch = err.match(/try\s+(?:season\s+)?(\d{4})/i);
    if (singleMatch) {
      const year = Number.parseInt(singleMatch[1], 10);
      if (year >= 2000 && year <= 2100) return year;
    }
  }
  return null;
}

function indexMatchesInCache(
  matches: Match[],
  ttlMs: number,
  source: CacheEntry<Match>['source']
) {
  for (const m of matches) {
    setCached(`match:${m.id}`, m, ttlMs, source);
  }
}

function recordApiError(entry: ApiErrorRecord) {
  console.warn('[API-Football Fallback]', {
    endpoint: entry.endpoint,
    httpStatus: entry.httpStatus,
    results: entry.results,
    errors: entry.errors,
    message: entry.message,
  });
  lastApiErrors.unshift(entry);
  if (lastApiErrors.length > 20) {
    lastApiErrors.length = 20;
  }
}

function isQuotaExhaustedOrLow(): boolean {
  return (
    quotaState.remaining !== null &&
    quotaState.remaining < FOOTBALL_CONFIG.RATE_LIMIT.MIN_REMAINING_FOR_LIVE_POLL
  );
}

/**
 * Performs a server-only call to API-Football (v3.football.api-sports.io),
 * checks rate limit headers, and validates data.errors + data.results.
 */
async function callApiFootball<T>(endpoint: string): Promise<{
  ok: boolean;
  response: T | null;
  results: number;
  errors: string[];
  errorMessage?: string;
}> {
  const apiKey = process.env.API_FOOTBALL_KEY;
  if (!apiKey) {
    return {
      ok: false,
      response: null,
      results: 0,
      errors: [],
      errorMessage: 'API_FOOTBALL_KEY is not configured on the server.',
    };
  }

  const url = `${FOOTBALL_CONFIG.API_BASE_URL}${endpoint}`;

  try {
    const res = await fetch(url, {
      headers: {
        'x-apisports-key': apiKey,
      },
      cache: 'no-store',
    });

    const remainingHeader = res.headers.get('x-ratelimit-requests-remaining');
    const limitHeader = res.headers.get('x-ratelimit-requests-limit');
    if (remainingHeader !== null) {
      const parsedRemaining = Number.parseInt(remainingHeader, 10);
      if (!Number.isNaN(parsedRemaining)) {
        quotaState.remaining = parsedRemaining;
        quotaState.updatedAt = new Date().toISOString();
      }
    }
    if (limitHeader !== null) {
      const parsedLimit = Number.parseInt(limitHeader, 10);
      if (!Number.isNaN(parsedLimit)) {
        quotaState.limit = parsedLimit;
      }
    }

    console.log(
      `[API-Football] ${endpoint} | status=${res.status} | x-ratelimit-requests-remaining=${remainingHeader ?? 'n/a'}`
    );

    if (!res.ok) {
      const msg = `API-Football returned HTTP ${res.status} for ${endpoint}`;
      recordApiError({
        endpoint,
        timestamp: new Date().toISOString(),
        httpStatus: res.status,
        errors: [msg],
        results: null,
        message: msg,
      });
      return { ok: false, response: null, results: 0, errors: [msg], errorMessage: msg };
    }

    const data = (await res.json()) as ApiFootballEnvelope<T>;
    const errors = extractApiErrors(data.errors);
    const results = typeof data.results === 'number' ? data.results : 0;

    if (errors.length > 0 || results === 0) {
      const msg =
        errors.length > 0
          ? `API-Football errors: ${errors.join('; ')}`
          : `API-Football returned 0 results for ${endpoint}`;
      recordApiError({
        endpoint,
        timestamp: new Date().toISOString(),
        httpStatus: res.status,
        errors,
        results,
        message: msg,
      });
      return {
        ok: false,
        response: null,
        results,
        errors,
        errorMessage: msg,
      };
    }

    return {
      ok: true,
      response: (data.response ?? null) as T | null,
      results,
      errors: [],
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error calling API-Football';
    recordApiError({
      endpoint,
      timestamp: new Date().toISOString(),
      httpStatus: null,
      errors: [msg],
      results: null,
      message: msg,
    });
    return { ok: false, response: null, results: 0, errors: [msg], errorMessage: msg };
  }
}

interface ApiFootballFixtureItem {
  fixture: {
    id: number;
    date: string;
    venue?: { name?: string };
    referee?: string;
    status: { short: string; elapsed: number | null };
  };
  league: { id: number; name: string; round?: string };
  teams: {
    home: { id: number; name: string; logo?: string };
    away: { id: number; name: string; logo?: string };
  };
  goals: { home: number | null; away: number | null };
  score: { halftime?: { home: number | null; away: number | null } };
}

function mapApiFootballFixtures(items: ApiFootballFixtureItem[]): Match[] {
  const mapped: Match[] = [];

  for (const item of items) {
    const slug = LEAGUE_ID_TO_SLUG.get(item.league.id);
    if (!slug) continue;

    const shortStatus = item.fixture.status.short;
    const status = ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE'].includes(shortStatus)
      ? 'LIVE'
      : ['FT', 'AET', 'PEN'].includes(shortStatus)
        ? 'FINISHED'
        : 'UPCOMING';

    const riyadhIso = toRiyadhIsoWithOffset(item.fixture.date);

    mapped.push({
      id: `af-${item.fixture.id}`,
      leagueSlug: slug,
      leagueId: item.league.id,
      date: getRiyadhDateString(riyadhIso),
      kickoffIso: riyadhIso,
      kickoffTime: getRiyadhTime24(riyadhIso),
      status,
      minute: item.fixture.status.elapsed,
      venue: item.fixture.venue?.name
        ? {
            ar: item.fixture.venue.name,
            fr: item.fixture.venue.name,
            en: item.fixture.venue.name,
          }
        : undefined,
      referee: item.fixture.referee || undefined,
      round: item.league.round
        ? { ar: item.league.round, fr: item.league.round, en: item.league.round }
        : undefined,
      homeTeam: {
        id: `af-team-${item.teams.home.id}`,
        name: {
          ar: translateTeamName(item.teams.home.name, 'ar'),
          fr: item.teams.home.name,
          en: item.teams.home.name,
        },
        shortName: item.teams.home.name.slice(0, 3).toUpperCase(),
        logo: item.teams.home.logo,
        primaryColor: '#931800',
        secondaryColor: '#ffffff',
        country: { ar: '', fr: '', en: '' },
        leagueSlug: slug,
      },
      awayTeam: {
        id: `af-team-${item.teams.away.id}`,
        name: {
          ar: translateTeamName(item.teams.away.name, 'ar'),
          fr: item.teams.away.name,
          en: item.teams.away.name,
        },
        shortName: item.teams.away.name.slice(0, 3).toUpperCase(),
        logo: item.teams.away.logo,
        primaryColor: '#0f172a',
        secondaryColor: '#ffffff',
        country: { ar: '', fr: '', en: '' },
        leagueSlug: slug,
      },
      homeScore: item.goals.home,
      awayScore: item.goals.away,
      halftimeScore:
        item.score.halftime?.home != null && item.score.halftime?.away != null
          ? { home: item.score.halftime.home, away: item.score.halftime.away }
          : null,
    });
  }

  return mapped.sort(compareByRiyadhKickoff);
}

/**
 * Resolves and caches the current season for a league for 24 hours.
 * Calls GET /leagues?id={leagueId}&current=true instead of hardcoding a season.
 */
export async function getCurrentSeason(leagueId: number): Promise<{
  season: number;
  source: 'api-football' | 'fallback';
  error?: string;
}> {
  const clampSeason = (year: number) =>
    planMaxSeason !== null ? Math.min(year, planMaxSeason) : year;

  const cached = seasonCache.get(leagueId);
  if (cached && Date.now() <= cached.expiresAt) {
    return { season: clampSeason(cached.season), source: 'api-football' };
  }

  const fallbackLeague = LEAGUES.find((l) => l.id === leagueId);
  const fallbackSeason = clampSeason(fallbackLeague?.season ?? new Date().getUTCFullYear());

  if (!process.env.API_FOOTBALL_KEY || isQuotaExhaustedOrLow()) {
    return { season: clampSeason(cached?.season ?? fallbackSeason), source: 'fallback' };
  }

  const res = await callApiFootball<
    Array<{
      seasons?: Array<{ year: number; current?: boolean }>;
    }>
  >(`/leagues?id=${encodeURIComponent(String(leagueId))}&current=true`);

  if (res.ok && Array.isArray(res.response) && res.response.length > 0) {
    const seasons = res.response[0].seasons || [];
    const current = seasons.find((s) => s.current) || seasons[0];
    if (current?.year) {
      const resolved = clampSeason(current.year);
      seasonCache.set(leagueId, {
        season: resolved,
        expiresAt: Date.now() + FOOTBALL_CONFIG.CACHE_TTL.SEASON_MS,
        updatedAt: new Date().toISOString(),
      });
      return { season: resolved, source: 'api-football' };
    }
  }

  const allowedMax = extractAllowedMaxSeason(res.errors);
  if (allowedMax !== null) {
    planMaxSeason = planMaxSeason !== null ? Math.min(planMaxSeason, allowedMax) : allowedMax;
  }

  // Fallback to previous cached season if available, else league fallback
  if (cached) {
    return { season: clampSeason(cached.season), source: 'fallback', error: res.errorMessage };
  }
  return { season: clampSeason(fallbackSeason), source: 'fallback', error: res.errorMessage };
}

/**
 * Fetches fixtures for a Riyadh date (YYYY-MM-DD) using ?date=YYYY-MM-DD&timezone=Asia/Riyadh.
 * Cached for 30 minutes (configurable). Falls back to stale cache on errors/quota issues.
 */
export async function getMatchesByDate(dateInput?: string): Promise<{
  date: string;
  matches: Match[];
  source: 'api-football' | 'cache' | 'demo';
  delayed: boolean;
  error?: string;
  remainingQuota: number | null;
  updatedAt: string;
}> {
  const date = dateInput || getRiyadhDateString();
  const cacheKey = `fixtures:${date}`;

  const cached = getCached<Match[]>(cacheKey);
  if (cached) {
    return {
      date,
      matches: cached.data,
      source: cached.source,
      delayed: false,
      remainingQuota: quotaState.remaining,
      updatedAt: cached.updatedAt,
    };
  }

  if (process.env.API_FOOTBALL_KEY) {
    const apiRes = await callApiFootball<ApiFootballFixtureItem[]>(
      `/fixtures?date=${encodeURIComponent(date)}&timezone=${encodeURIComponent(
        FOOTBALL_CONFIG.TIMEZONE
      )}`
    );

    if (apiRes.ok && Array.isArray(apiRes.response)) {
      const mapped = mapApiFootballFixtures(apiRes.response);
      if (mapped.length > 0) {
        setCached(
          cacheKey,
          mapped,
          FOOTBALL_CONFIG.CACHE_TTL.FIXTURES_BY_DATE_MS,
          'api-football'
        );
        indexMatchesInCache(
          mapped,
          FOOTBALL_CONFIG.CACHE_TTL.FIXTURES_BY_DATE_MS,
          'api-football'
        );

        if (date === getRiyadhDateString()) {
          todayLeagueCounts.clear();
          for (const m of mapped) {
            todayLeagueCounts.set(m.leagueId, (todayLeagueCounts.get(m.leagueId) || 0) + 1);
          }
        }

        return {
          date,
          matches: mapped,
          source: 'api-football',
          delayed: false,
          remainingQuota: quotaState.remaining,
          updatedAt: new Date().toISOString(),
        };
      }

      // Supported leagues returned 0 matches even though API returned results
      const emptyMsg = 'No tracked competition fixtures returned by API-Football for this date.';
      const stale = getStaleCached<Match[]>(cacheKey);
      if (stale) {
        return {
          date,
          matches: stale.data,
          source: 'cache',
          delayed: true,
          error: emptyMsg,
          remainingQuota: quotaState.remaining,
          updatedAt: stale.updatedAt,
        };
      }
    }

    // API failed, returned errors, or returned 0 results -> fall back to last cached data first
    const stale = getStaleCached<Match[]>(cacheKey);
    if (stale) {
      return {
        date,
        matches: stale.data,
        source: 'cache',
        delayed: true,
        error: apiRes.errorMessage || 'Unable to refresh fixtures from API-Football.',
        remainingQuota: quotaState.remaining,
        updatedAt: stale.updatedAt,
      };
    }

    // No stale API cache available yet -> fall back to demo schedule with error notice
    const demo = generateMatchesForDate(date);
    setCached(cacheKey, demo, FOOTBALL_CONFIG.CACHE_TTL.FIXTURES_BY_DATE_MS, 'demo');
    indexMatchesInCache(demo, FOOTBALL_CONFIG.CACHE_TTL.FIXTURES_BY_DATE_MS, 'demo');
    return {
      date,
      matches: demo,
      source: 'demo',
      delayed: true,
      error: apiRes.errorMessage || 'API-Football returned no fixtures; showing fallback schedule.',
      remainingQuota: quotaState.remaining,
      updatedAt: new Date().toISOString(),
    };
  }

  const demo = generateMatchesForDate(date);
  setCached(cacheKey, demo, FOOTBALL_CONFIG.CACHE_TTL.FIXTURES_BY_DATE_MS, 'demo');
  indexMatchesInCache(demo, FOOTBALL_CONFIG.CACHE_TTL.FIXTURES_BY_DATE_MS, 'demo');
  if (date === getRiyadhDateString()) {
    todayLeagueCounts.clear();
    for (const m of demo) {
      todayLeagueCounts.set(m.leagueId, (todayLeagueCounts.get(m.leagueId) || 0) + 1);
    }
  }
  return {
    date,
    matches: demo,
    source: 'demo',
    delayed: false,
    remainingQuota: quotaState.remaining,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Fetches live matches in ONE shared server request (/fixtures?live=all&timezone=Asia/Riyadh).
 * Guards:
 * 1) Cache shared across all visitors for 5 minutes (configurable).
 * 2) Stops live polling if x-ratelimit-requests-remaining < 10.
 * 3) Only calls API if at least one match today is within its live window.
 */
export async function getLiveMatches(): Promise<{
  matches: Match[];
  source: 'api-football' | 'cache' | 'demo';
  delayed: boolean;
  pollingPaused: boolean;
  inLiveWindow: boolean;
  error?: string;
  remainingQuota: number | null;
  updatedAt: string;
}> {
  const today = getRiyadhDateString();
  const liveCacheKey = 'live:all';

  const cachedLive = getCached<Match[]>(liveCacheKey);
  if (cachedLive) {
    return {
      matches: cachedLive.data,
      source: cachedLive.source,
      delayed: false,
      pollingPaused: isQuotaExhaustedOrLow(),
      inLiveWindow: cachedLive.data.length > 0,
      remainingQuota: quotaState.remaining,
      updatedAt: cachedLive.updatedAt,
    };
  }

  // Check if quota is below threshold (< 10)
  if (isQuotaExhaustedOrLow()) {
    console.warn(
      `[API-Football] Live polling paused: remaining quota (${quotaState.remaining}) < ${FOOTBALL_CONFIG.RATE_LIMIT.MIN_REMAINING_FOR_LIVE_POLL}`
    );
    const staleLive = getStaleCached<Match[]>(liveCacheKey);
    return {
      matches: staleLive?.data ?? [],
      source: 'cache',
      delayed: true,
      pollingPaused: true,
      inLiveWindow: true,
      error: `Daily API quota is low (${quotaState.remaining} remaining). Serving cached data.`,
      remainingQuota: quotaState.remaining,
      updatedAt: staleLive?.updatedAt ?? new Date().toISOString(),
    };
  }

  // Check if at least one match today is in its live window
  const todayFixtures = await getMatchesByDate(today);
  const inWindow = todayFixtures.matches.some((m) => isMatchInLiveWindow(m));

  if (!inWindow) {
    const staleLive = getStaleCached<Match[]>(liveCacheKey);
    return {
      matches: staleLive?.data ?? [],
      source: 'cache',
      delayed: false,
      pollingPaused: false,
      inLiveWindow: false,
      remainingQuota: quotaState.remaining,
      updatedAt: new Date().toISOString(),
    };
  }

  if (process.env.API_FOOTBALL_KEY) {
    const apiRes = await callApiFootball<ApiFootballFixtureItem[]>(
      `/fixtures?live=all&timezone=${encodeURIComponent(FOOTBALL_CONFIG.TIMEZONE)}`
    );

    if (apiRes.ok && Array.isArray(apiRes.response)) {
      const liveMatches = mapApiFootballFixtures(apiRes.response);
      setCached(liveCacheKey, liveMatches, FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS, 'api-football');

      // Merge fresh live scores into today's cached fixture list
      const todayKey = `fixtures:${today}`;
      const existingToday = getCached<Match[]>(todayKey) || getStaleCached<Match[]>(todayKey);
      if (existingToday && liveMatches.length > 0) {
        const liveById = new Map(liveMatches.map((m) => [m.id, m]));
        const merged = existingToday.data.map((m) => liveById.get(m.id) ?? m);
        setCached(
          todayKey,
          merged,
          FOOTBALL_CONFIG.CACHE_TTL.FIXTURES_BY_DATE_MS,
          'api-football'
        );
      }

      return {
        matches: liveMatches,
        source: 'api-football',
        delayed: false,
        pollingPaused: isQuotaExhaustedOrLow(),
        inLiveWindow: true,
        remainingQuota: quotaState.remaining,
        updatedAt: new Date().toISOString(),
      };
    }

    const staleLive = getStaleCached<Match[]>(liveCacheKey);
    if (staleLive) {
      return {
        matches: staleLive.data,
        source: 'cache',
        delayed: true,
        pollingPaused: isQuotaExhaustedOrLow(),
        inLiveWindow: true,
        error: apiRes.errorMessage || 'Unable to refresh live scores from API-Football.',
        remainingQuota: quotaState.remaining,
        updatedAt: staleLive.updatedAt,
      };
    }

    const demoLive = todayFixtures.matches.filter((m) => m.status === 'LIVE');
    return {
      matches: demoLive,
      source: 'demo',
      delayed: true,
      pollingPaused: isQuotaExhaustedOrLow(),
      inLiveWindow: true,
      error: apiRes.errorMessage || 'Unable to refresh live scores; showing fallback data.',
      remainingQuota: quotaState.remaining,
      updatedAt: new Date().toISOString(),
    };
  }

  // Demo mode live matches
  const demoLive = todayFixtures.matches.filter((m) => m.status === 'LIVE');
  setCached(liveCacheKey, demoLive, FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS, 'demo');
  return {
    matches: demoLive,
    source: 'demo',
    delayed: false,
    pollingPaused: false,
    inLiveWindow: true,
    remainingQuota: quotaState.remaining,
    updatedAt: new Date().toISOString(),
  };
}

export async function getMatchById(id: string): Promise<Match | null> {
  const cacheKey = `match:${id}`;
  const cached = getCached<Match>(cacheKey);
  if (cached) return cached.data;

  // Check any already-cached fixtures lists (fresh or stale) before making external API calls
  for (const [key, entry] of freshCache.entries()) {
    if (!key.startsWith('fixtures:')) continue;
    const found = (entry.data as Match[]).find((m) => m.id === id);
    if (found) {
      setCached(cacheKey, found, FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS, entry.source);
      return found;
    }
  }
  for (const [key, entry] of staleCache.entries()) {
    if (!key.startsWith('fixtures:')) continue;
    const found = (entry.data as Match[]).find((m) => m.id === id);
    if (found) {
      setCached(cacheKey, found, FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS, 'cache');
      return found;
    }
  }

  const today = getRiyadhDateString();
  const candidateDates = [today, shiftRiyadhDate(today, -1), shiftRiyadhDate(today, 1)];

  const dateMatch = id.match(/^m-(\d{4}-\d{2}-\d{2})-/);
  if (dateMatch && !candidateDates.includes(dateMatch[1])) {
    candidateDates.unshift(dateMatch[1]);
  }

  // First try today's fixtures (usually already warmed from home page)
  const todayResult = await getMatchesByDate(today);
  const foundToday = todayResult.matches.find((m) => m.id === id);
  if (foundToday) {
    setCached(cacheKey, foundToday, FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS, todayResult.source);
    return foundToday;
  }

  // Direct targeted lookup for API-Football fixture IDs (1 request instead of scanning multiple days)
  const afMatch = id.match(/^af-(\d+)$/);
  if (afMatch && process.env.API_FOOTBALL_KEY && !isQuotaExhaustedOrLow()) {
    const apiRes = await callApiFootball<ApiFootballFixtureItem[]>(
      `/fixtures?id=${encodeURIComponent(afMatch[1])}&timezone=${encodeURIComponent(
        FOOTBALL_CONFIG.TIMEZONE
      )}`
    );
    if (apiRes.ok && Array.isArray(apiRes.response)) {
      const mapped = mapApiFootballFixtures(apiRes.response);
      if (mapped[0]) {
        setCached(cacheKey, mapped[0], FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS, 'api-football');
        return mapped[0];
      }
    }
  }

  for (const d of candidateDates) {
    if (d === today) continue;
    const { matches, source } = await getMatchesByDate(d);
    const found = matches.find((m) => m.id === id);
    if (found) {
      setCached(cacheKey, found, FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS, source);
      return found;
    }
  }

  const staleMatch = getStaleCached<Match>(cacheKey);
  return staleMatch ? staleMatch.data : null;
}

interface ApiFootballStandingEntry {
  rank: number;
  team: { id: number; name: string; logo?: string };
  points: number;
  goalsDiff: number;
  form?: string;
  description?: string;
  all: {
    played: number;
    win: number;
    draw: number;
    lose: number;
    goals: { for: number; against: number };
  };
}

/**
 * Fetches league standings using dynamically resolved current season.
 * Cached for 6 hours (configurable).
 */
export async function getLeagueStandings(leagueSlug: CompetitionSlug): Promise<{
  league: LeagueInfo;
  season: number;
  standings: StandingsRow[];
  topScorers: TopScorer[];
  fixtures: Match[];
  source: 'api-football' | 'cache' | 'demo';
  delayed: boolean;
  error?: string;
  remainingQuota: number | null;
  updatedAt: string;
}> {
  const baseLeague = LEAGUES.find((l) => l.slug === leagueSlug) || LEAGUES[0];
  const cacheKey = `standings:${baseLeague.slug}`;

  const cached = getCached<{
    season: number;
    standings: StandingsRow[];
    topScorers: TopScorer[];
    fixtures: Match[];
  }>(cacheKey);

  if (cached) {
    return {
      league: { ...baseLeague, season: cached.data.season },
      season: cached.data.season,
      standings: cached.data.standings,
      topScorers: cached.data.topScorers,
      fixtures: cached.data.fixtures,
      source: cached.source,
      delayed: false,
      remainingQuota: quotaState.remaining,
      updatedAt: cached.updatedAt,
    };
  }

  const today = getRiyadhDateString();
  const seasonResult = await getCurrentSeason(baseLeague.id);
  let season = planMaxSeason !== null ? Math.min(seasonResult.season, planMaxSeason) : seasonResult.season;

  if (process.env.API_FOOTBALL_KEY && !isQuotaExhaustedOrLow()) {
    let apiRes = await callApiFootball<
      Array<{
        league: {
          season: number;
          standings: ApiFootballStandingEntry[][];
        };
      }>
    >(`/standings?league=${encodeURIComponent(String(baseLeague.id))}&season=${encodeURIComponent(String(season))}`);

    if (!apiRes.ok) {
      const allowedMax = extractAllowedMaxSeason(apiRes.errors);
      if (allowedMax !== null && allowedMax < season && !isQuotaExhaustedOrLow()) {
        planMaxSeason = planMaxSeason !== null ? Math.min(planMaxSeason, allowedMax) : allowedMax;
        season = planMaxSeason;
        seasonCache.set(baseLeague.id, {
          season,
          expiresAt: Date.now() + FOOTBALL_CONFIG.CACHE_TTL.SEASON_MS,
          updatedAt: new Date().toISOString(),
        });
        apiRes = await callApiFootball<
          Array<{
            league: {
              season: number;
              standings: ApiFootballStandingEntry[][];
            };
          }>
        >(`/standings?league=${encodeURIComponent(String(baseLeague.id))}&season=${encodeURIComponent(String(season))}`);
      }
    }

    if (apiRes.ok && Array.isArray(apiRes.response) && apiRes.response.length > 0) {
      const table = apiRes.response[0].league.standings?.[0] || [];
      if (table.length > 0) {
        const mappedStandings: StandingsRow[] = table.map((row) => {
          const desc = (row.description || '').toLowerCase();
          const zone: StandingsRow['zone'] = desc.includes('relegation')
            ? 'relegation'
            : desc.includes('champions') || row.rank <= 4
              ? 'champions'
              : desc.includes('europa') || desc.includes('confederation') || desc.includes('conference')
                ? 'continental'
                : undefined;

          const parsedForm = (row.form || '')
            .split('')
            .filter((c): c is 'W' | 'D' | 'L' => c === 'W' || c === 'D' || c === 'L')
            .slice(-5);

          return {
            rank: row.rank,
            team: {
              id: `af-team-${row.team.id}`,
              name: {
                ar: translateTeamName(row.team.name, 'ar'),
                fr: row.team.name,
                en: row.team.name,
              },
              shortName: row.team.name.slice(0, 3).toUpperCase(),
              logo: row.team.logo,
              primaryColor: baseLeague.accentColor,
              secondaryColor: '#ffffff',
              country: baseLeague.country,
              leagueSlug: baseLeague.slug,
            },
            played: row.all.played,
            won: row.all.win,
            drawn: row.all.draw,
            lost: row.all.lose,
            goalsFor: row.all.goals.for,
            goalsAgainst: row.all.goals.against,
            goalDiff: row.goalsDiff,
            points: row.points,
            form: parsedForm,
            zone,
          };
        });

        const todayFixtures = await getMatchesByDate(today);
        const leagueFixtures = todayFixtures.matches.filter(
          (m) => m.leagueSlug === baseLeague.slug
        );

        const payload = {
          season,
          standings: mappedStandings,
          topScorers: MOCK_TOP_SCORERS[baseLeague.slug] || [],
          fixtures: leagueFixtures,
        };

        setCached(cacheKey, payload, FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS, 'api-football');
        return {
          league: { ...baseLeague, season },
          ...payload,
          source: 'api-football',
          delayed: false,
          remainingQuota: quotaState.remaining,
          updatedAt: new Date().toISOString(),
        };
      }
    }

    const stale = getStaleCached<{
      season: number;
      standings: StandingsRow[];
      topScorers: TopScorer[];
      fixtures: Match[];
    }>(cacheKey);

    if (stale) {
      return {
        league: { ...baseLeague, season: stale.data.season },
        ...stale.data,
        source: 'cache',
        delayed: true,
        error: apiRes.errorMessage || 'Unable to refresh standings from API-Football.',
        remainingQuota: quotaState.remaining,
        updatedAt: stale.updatedAt,
      };
    }

    const fallbackFixtures = [
      ...generateMatchesForDate(shiftRiyadhDate(today, -1)),
      ...generateMatchesForDate(today),
      ...generateMatchesForDate(shiftRiyadhDate(today, 1)),
    ]
      .filter((m) => m.leagueSlug === baseLeague.slug)
      .sort(compareByRiyadhKickoff);

    const demoPayload = {
      season,
      standings: MOCK_STANDINGS[baseLeague.slug] || [],
      topScorers: MOCK_TOP_SCORERS[baseLeague.slug] || [],
      fixtures: fallbackFixtures,
    };

    // Short cooldown cache so repeated navigations/prefetches don't re-hit blocked endpoints
    setCached(cacheKey, demoPayload, FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS, 'demo');

    return {
      league: { ...baseLeague, season },
      ...demoPayload,
      source: 'demo',
      delayed: true,
      error: apiRes.errorMessage || seasonResult.error || 'Standings temporarily unavailable from API-Football.',
      remainingQuota: quotaState.remaining,
      updatedAt: new Date().toISOString(),
    };
  }

  const allMatches = [
    ...generateMatchesForDate(shiftRiyadhDate(today, -1)),
    ...generateMatchesForDate(today),
    ...generateMatchesForDate(shiftRiyadhDate(today, 1)),
  ]
    .filter((m) => m.leagueSlug === baseLeague.slug)
    .sort(compareByRiyadhKickoff);

  const payload = {
    season,
    standings: MOCK_STANDINGS[baseLeague.slug] || [],
    topScorers: MOCK_TOP_SCORERS[baseLeague.slug] || [],
    fixtures: allMatches,
  };

  const delayedBecauseQuota = Boolean(process.env.API_FOOTBALL_KEY) && isQuotaExhaustedOrLow();
  if (!delayedBecauseQuota) {
    setCached(cacheKey, payload, FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS, 'demo');
  }

  return {
    league: { ...baseLeague, season },
    ...payload,
    source: delayedBecauseQuota ? 'cache' : 'demo',
    delayed: delayedBecauseQuota,
    error: delayedBecauseQuota
      ? `Daily API quota is low (${quotaState.remaining} remaining). Serving fallback data.`
      : undefined,
    remainingQuota: quotaState.remaining,
    updatedAt: new Date().toISOString(),
  };
}

export async function getTeamById(id: string): Promise<{
  team: TeamSummary;
  squad: PlayerProfile[];
  matches: Match[];
} | null> {
  const cacheKey = `team:${id}`;
  const cached = getCached<{
    team: TeamSummary;
    squad: PlayerProfile[];
    matches: Match[];
  }>(cacheKey);
  if (cached) return cached.data;

  const team = TEAMS[id];
  if (!team) return null;

  const today = getRiyadhDateString();
  const matches = [
    ...generateMatchesForDate(shiftRiyadhDate(today, -1)),
    ...generateMatchesForDate(today),
    ...generateMatchesForDate(shiftRiyadhDate(today, 1)),
  ]
    .filter((m) => m.homeTeam.id === id || m.awayTeam.id === id)
    .sort(compareByRiyadhKickoff);

  const squad = PLAYERS.filter((p) => p.teamId === id);
  const result = { team, squad, matches };
  setCached(cacheKey, result, FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS, 'demo');
  return result;
}

export async function getPlayerById(id: string): Promise<{
  player: PlayerProfile;
  team: TeamSummary | null;
  recentMatches: Match[];
} | null> {
  const cacheKey = `player:${id}`;
  const cached = getCached<{
    player: PlayerProfile;
    team: TeamSummary | null;
    recentMatches: Match[];
  }>(cacheKey);
  if (cached) return cached.data;

  const player = PLAYERS.find((p) => p.id === id);
  if (!player) return null;

  const team = TEAMS[player.teamId] || null;
  const today = getRiyadhDateString();
  const recentMatches = [
    ...generateMatchesForDate(shiftRiyadhDate(today, -1)),
    ...generateMatchesForDate(today),
    ...generateMatchesForDate(shiftRiyadhDate(today, 1)),
  ]
    .filter((m) => m.homeTeam.id === player.teamId || m.awayTeam.id === player.teamId)
    .sort(compareByRiyadhKickoff);

  const result = { player, team, recentMatches };
  setCached(cacheKey, result, FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS, 'demo');
  return result;
}

export async function searchAll(query: string): Promise<SearchResults> {
  const q = query.trim().toLowerCase();
  if (!q) {
    return { leagues: [], teams: [], players: [], articles: [] };
  }

  const leagues = LEAGUES.filter(
    (l) =>
      l.name.ar.toLowerCase().includes(q) ||
      l.name.fr.toLowerCase().includes(q) ||
      l.name.en.toLowerCase().includes(q) ||
      l.country.ar.toLowerCase().includes(q) ||
      l.country.en.toLowerCase().includes(q)
  ).slice(0, 5);

  const teams = Object.values(TEAMS)
    .filter(
      (t) =>
        t.name.ar.toLowerCase().includes(q) ||
        t.name.fr.toLowerCase().includes(q) ||
        t.name.en.toLowerCase().includes(q) ||
        t.shortName.toLowerCase().includes(q)
    )
    .slice(0, 8);

  const players = PLAYERS.filter(
    (p) =>
      p.name.ar.toLowerCase().includes(q) ||
      p.name.fr.toLowerCase().includes(q) ||
      p.name.en.toLowerCase().includes(q)
  ).slice(0, 6);

  const articles = getAllArticles()
    .filter(
      (a) =>
        a.title.ar.toLowerCase().includes(q) ||
        a.title.fr.toLowerCase().includes(q) ||
        a.title.en.toLowerCase().includes(q) ||
        a.excerpt.ar.toLowerCase().includes(q)
    )
    .slice(0, 4);

  return { leagues, teams, players, articles };
}

export function getAllLeagues(): LeagueInfo[] {
  return [...LEAGUES].sort((a, b) => a.priority - b.priority);
}

export function getAllTeams(): TeamSummary[] {
  return Object.values(TEAMS);
}

export function getAllPlayers(): PlayerProfile[] {
  return PLAYERS;
}

/**
 * Returns server diagnostics for /api/debug.
 */
export function getDebugSnapshot() {
  const now = new Date();
  const riyadhDate = getRiyadhDateString(now);

  const leagueCoverage: LeagueCoverageState[] = getAllLeagues().map((l) => {
    const sc = seasonCache.get(l.id);
    const hasStandings =
      Boolean(getCached(`standings:${l.slug}`)) || Boolean(getStaleCached(`standings:${l.slug}`));

    return {
      id: l.id,
      slug: l.slug,
      name: l.name.en,
      currentSeason: sc?.season ?? null,
      seasonSource: sc ? 'api-football' : 'none',
      seasonUpdatedAt: sc?.updatedAt ?? null,
      fixturesCountToday: todayLeagueCounts.get(l.id) ?? 0,
      standingsCached: hasStandings,
    };
  });

  return {
    riyadhDate,
    riyadhTime: toRiyadhTime(now, 'en', { includeSeconds: true }),
    riyadhIso: toRiyadhIsoWithOffset(now),
    apiKeyConfigured: Boolean(process.env.API_FOOTBALL_KEY),
    remainingQuota: {
      remaining: quotaState.remaining,
      limit: quotaState.limit,
      updatedAt: quotaState.updatedAt,
      livePollingPaused: isQuotaExhaustedOrLow(),
    },
    leagueCoverage,
    lastApiErrors,
    cacheConfig: FOOTBALL_CONFIG.CACHE_TTL,
  };
}
