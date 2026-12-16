import { FOOTBALL_CONFIG } from '@/lib/config/football';
import type {
  ApiErrorRecord,
  CompetitionSlug,
  DataSource,
  LeagueInfo,
  LineupPlayer,
  Match,
  MatchEvent,
  MatchStat,
  MatchStatus,
  PlayerProfile,
  SearchResults,
  SectionStatus,
  StandingsRow,
  TeamSummary,
  TopScorer,
} from '@/lib/types';
import {
  compareByMoroccoKickoff,
  getMoroccoDateString,
  getMoroccoTime24,
  isMatchInLiveWindow,
  shiftMoroccoDate,
  toMoroccoIsoWithOffset,
  toMoroccoTime,
} from '@/lib/time';
import {
  getServerSecretStatus,
  getServerSecretValue,
  type ServerSecretStatus,
} from '@/lib/server/env';
import { getAllArticles } from './articles';
import { resolveEnglishSearchFromArabic, translateTeamName } from './team-translations';
import { LEAGUES } from './leagues';
import {
  dedupeInFlight,
  getSharedFootballStore,
  readEdgeCache,
  resetSharedFootballStore,
  writeEdgeCache,
  type CacheEntry,
  type DiagnosticRecord,
  type ResolvedLeagueSeasons,
} from './cache-store';

interface LeagueCoverageState {
  id: number;
  slug: CompetitionSlug;
  name: string;
  verifiedApiName: string | null;
  verifiedCountry: string | null;
  availableSeasons: number[];
  currentSeason: number | null;
  seasonSource: DataSource;
  seasonUpdatedAt: string | null;
  fixturesCountToday: number;
  standingsCached: boolean;
}

interface ApiFootballEnvelope<T> {
  errors?: unknown;
  results?: number;
  response?: T;
}

interface ApiFootballLeagueResponseItem {
  league?: {
    id?: number;
    name?: string;
    type?: string;
  };
  country?: {
    name?: string;
  };
  seasons?: Array<{
    year?: number;
    start?: string;
    end?: string;
    current?: boolean;
  }>;
}

interface ApiFootballEventItem {
  time?: { elapsed?: number | null; extra?: number | null };
  team?: { id?: number; name?: string };
  player?: { id?: number | null; name?: string | null };
  assist?: { id?: number | null; name?: string | null };
  type?: string;
  detail?: string;
}

interface ApiFootballLineupItem {
  team?: { id?: number; name?: string };
  formation?: string | null;
  startXI?: Array<{
    player?: { id?: number; name?: string; number?: number; pos?: string };
  }>;
  substitutes?: Array<{
    player?: { id?: number; name?: string; number?: number; pos?: string };
  }>;
}

interface ApiFootballStatisticGroup {
  team?: { id?: number; name?: string };
  statistics?: Array<{ type?: string; value?: string | number | null }>;
}

interface ApiFootballFixtureItem {
  fixture: {
    id: number;
    date: string;
    venue?: { name?: string };
    referee?: string;
    status: { short: string; elapsed: number | null };
  };
  league: { id: number; name: string; season?: number; round?: string };
  teams: {
    home: { id: number; name: string; logo?: string };
    away: { id: number; name: string; logo?: string };
  };
  goals: { home: number | null; away: number | null };
  score: { halftime?: { home: number | null; away: number | null } };
  events?: ApiFootballEventItem[];
  lineups?: ApiFootballLineupItem[];
  statistics?: ApiFootballStatisticGroup[];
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

interface ApiFootballTopScorerItem {
  player?: {
    id?: number;
    name?: string;
    nationality?: string;
    age?: number;
    height?: string;
  };
  statistics?: Array<{
    team?: { id?: number; name?: string; logo?: string };
    league?: { id?: number; name?: string; season?: number };
    games?: { appearences?: number | null; position?: string | null; minutes?: number | null; number?: number | null };
    goals?: { total?: number | null; assists?: number | null };
    cards?: { yellow?: number | null };
  }>;
}

// Shared store anchored on globalThis so separate Next.js route chunks & worker isolates share state
const sharedStore = getSharedFootballStore();
const freshCache = sharedStore.freshCache;
const staleCache = sharedStore.staleCache;
const seasonCache = sharedStore.seasonCache;
const quotaState = sharedStore.quotaState;
const lastApiErrors = sharedStore.lastApiErrors;
const lastApiDiagnostics = sharedStore.lastApiDiagnostics;
const todayLeagueCounts = sharedStore.todayLeagueCounts;

const RATE_LIMIT_COOLDOWN_MS = 15_000;

const LEAGUE_ID_TO_SLUG = new Map<number, CompetitionSlug>(
  LEAGUES.map((l) => [l.id, l.slug])
);

const LIVE_STATUS_CODES = new Set(['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE']);
const FINISHED_STATUS_CODES = new Set(['FT', 'AET', 'PEN', 'AWD', 'WO']);
const POSTPONED_STATUS_CODES = new Set(['PST', 'CANC', 'ABD', 'SUSP', 'INT']);

export function buildCacheKey(
  endpoint: string,
  params: {
    leagueId?: number | null;
    season?: number | null;
    date?: string;
    timezone?: string;
    live?: string;
    id?: string | number;
    slug?: string;
  } = {}
): string {
  const parts = [`endpoint=${endpoint}`];
  if (params.slug) parts.push(`slug=${params.slug}`);
  if (params.leagueId !== undefined && params.leagueId !== null) {
    parts.push(`leagueId=${params.leagueId}`);
  }
  if (params.season !== undefined && params.season !== null) {
    parts.push(`season=${params.season}`);
  }
  if (params.date) parts.push(`date=${params.date}`);
  if (params.live) parts.push(`live=${params.live}`);
  if (params.id !== undefined) parts.push(`id=${params.id}`);
  if (params.timezone) parts.push(`timezone=${params.timezone}`);
  return parts.join('|');
}

export function clearFootballCachesForTest() {
  resetSharedFootballStore();
}

function getCached<T>(
  key: string,
  expected?: { endpoint?: string; leagueId?: number | null; season?: number | null }
): CacheEntry<T> | null {
  const entry = freshCache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    freshCache.delete(key);
    return null;
  }
  if (expected) {
    if (expected.endpoint !== undefined && entry.endpoint !== expected.endpoint) {
      freshCache.delete(key);
      return null;
    }
    if (expected.leagueId !== undefined && entry.leagueId !== expected.leagueId) {
      freshCache.delete(key);
      return null;
    }
    if (expected.season !== undefined && entry.season !== expected.season) {
      freshCache.delete(key);
      return null;
    }
  }
  return entry;
}

function getStaleCached<T>(
  key: string,
  expected?: { endpoint?: string; leagueId?: number | null; season?: number | null }
): CacheEntry<T> | null {
  const entry = staleCache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (expected) {
    if (expected.endpoint !== undefined && entry.endpoint !== expected.endpoint) return null;
    if (expected.leagueId !== undefined && entry.leagueId !== expected.leagueId) return null;
    if (expected.season !== undefined && entry.season !== expected.season) return null;
  }
  return entry;
}

async function getCachedWithEdge<T>(
  key: string,
  expected?: { endpoint?: string; leagueId?: number | null; season?: number | null }
): Promise<{ fresh: CacheEntry<T> | null; stale: CacheEntry<T> | null }> {
  const memFresh = getCached<T>(key, expected);
  if (memFresh) {
    return { fresh: memFresh, stale: getStaleCached<T>(key, expected) ?? memFresh };
  }
  const memStale = getStaleCached<T>(key, expected);
  const edge = await readEdgeCache<T>(key, expected);
  return {
    fresh: edge.fresh,
    stale: memStale ?? edge.stale,
  };
}

function setCached<T>(
  key: string,
  data: T,
  ttlMs: number,
  source: DataSource,
  meta: { endpoint: string; leagueId?: number | null; season?: number | null }
): CacheEntry<T> {
  const entry: CacheEntry<T> = {
    data,
    expiresAt: Date.now() + ttlMs,
    updatedAt: new Date().toISOString(),
    source,
    endpoint: meta.endpoint,
    leagueId: meta.leagueId ?? null,
    season: meta.season ?? null,
  };
  freshCache.set(key, entry);
  // Only store verified real API responses in staleCache (never unavailable/error entries)
  if (source === 'api-football') {
    staleCache.set(key, entry);
  }
  return entry;
}

async function setCachedWithEdge<T>(
  key: string,
  data: T,
  ttlMs: number,
  source: DataSource,
  meta: { endpoint: string; leagueId?: number | null; season?: number | null }
): Promise<CacheEntry<T>> {
  const entry = setCached(key, data, ttlMs, source, meta);
  if (source === 'api-football') {
    await writeEdgeCache(key, entry, ttlMs);
  }
  return entry;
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

function indexMatchesInCache(
  matches: Match[],
  ttlMs: number,
  source: DataSource
) {
  for (const m of matches) {
    setCached(`match:${m.id}`, m, ttlMs, source, {
      endpoint: '/fixtures',
      leagueId: m.leagueId,
      season: m.season ?? null,
    });
  }
}

function recordDiagnostic(entry: DiagnosticRecord) {
  lastApiDiagnostics.unshift(entry);
  if (lastApiDiagnostics.length > 50) {
    lastApiDiagnostics.length = 50;
  }
}

function recordApiError(entry: ApiErrorRecord) {
  console.warn('[API-Football Error]', {
    endpoint: entry.endpoint,
    leagueId: entry.leagueId ?? null,
    season: entry.season ?? null,
    httpStatus: entry.httpStatus,
    results: entry.results,
    errors: entry.errors,
    message: entry.message,
    timestamp: entry.timestamp,
  });
  lastApiErrors.unshift(entry);
  if (lastApiErrors.length > 30) {
    lastApiErrors.length = 30;
  }
}

function isQuotaExhaustedOrLow(): boolean {
  return (
    quotaState.remaining !== null &&
    quotaState.remaining < FOOTBALL_CONFIG.RATE_LIMIT.MIN_REMAINING_FOR_LIVE_POLL
  );
}

function isRateLimitCooldownActive(): boolean {
  if (sharedStore.rateLimitUntilMs === null) return false;
  if (Date.now() >= sharedStore.rateLimitUntilMs) {
    sharedStore.rateLimitUntilMs = null;
    return false;
  }
  return true;
}

function isRateLimitMessage(httpStatus: number | null, errors: string[]): boolean {
  if (httpStatus === 429) return true;
  return errors.some((err) => /rate\s*limit|too many requests|requests per minute/i.test(err));
}

/**
 * Performs a server-only call to API-Football (v3.football.api-sports.io),
 * deduplicates identical in-flight calls, tracks rate-limit cooldowns, and logs non-secret diagnostics.
 */
async function callApiFootball<T>(
  endpoint: string,
  meta: { leagueId?: number | null; season?: number | null } = {}
): Promise<{
  ok: boolean;
  response: T | null;
  results: number;
  errors: string[];
  httpStatus: number | null;
  rateLimited: boolean;
  errorMessage?: string;
  timestamp: string;
}> {
  const timestamp = new Date().toISOString();
  const apiKey = await getServerSecretValue('API_FOOTBALL_KEY');
  if (!apiKey) {
    const errorMessage = 'API_FOOTBALL_KEY is not configured on the server.';
    recordDiagnostic({
      endpoint,
      leagueId: meta.leagueId ?? null,
      season: meta.season ?? null,
      httpStatus: null,
      results: 0,
      errors: [errorMessage],
      timestamp,
    });
    return {
      ok: false,
      response: null,
      results: 0,
      errors: [errorMessage],
      httpStatus: null,
      rateLimited: false,
      errorMessage,
      timestamp,
    };
  }

  if (isRateLimitCooldownActive()) {
    const errorMessage = 'API-Football temporary rate limit cooldown active (HTTP 429).';
    return {
      ok: false,
      response: null,
      results: 0,
      errors: [errorMessage],
      httpStatus: 429,
      rateLimited: true,
      errorMessage,
      timestamp,
    };
  }

  return dedupeInFlight(`api:${endpoint}`, async () => {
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

      if (!res.ok) {
        const msg = `API-Football returned HTTP ${res.status} for ${endpoint}`;
        const rateLimited = res.status === 429;
        if (rateLimited) {
          sharedStore.rateLimitUntilMs = Date.now() + RATE_LIMIT_COOLDOWN_MS;
        }
        recordDiagnostic({
          endpoint,
          leagueId: meta.leagueId ?? null,
          season: meta.season ?? null,
          httpStatus: res.status,
          results: 0,
          errors: [msg],
          timestamp,
        });
        recordApiError({
          endpoint,
          leagueId: meta.leagueId ?? null,
          season: meta.season ?? null,
          timestamp,
          httpStatus: res.status,
          errors: [msg],
          results: null,
          message: msg,
        });
        return {
          ok: false,
          response: null,
          results: 0,
          errors: [msg],
          httpStatus: res.status,
          rateLimited,
          errorMessage: msg,
          timestamp,
        };
      }

      const data = (await res.json()) as ApiFootballEnvelope<T>;
      const errors = extractApiErrors(data.errors);
      const results =
        typeof data.results === 'number'
          ? data.results
          : Array.isArray(data.response)
            ? data.response.length
            : 0;

      console.log(
        '[API-Football]',
        JSON.stringify({
          endpoint,
          leagueId: meta.leagueId ?? null,
          season: meta.season ?? null,
          httpStatus: res.status,
          results,
          errors,
          remainingQuota: quotaState.remaining,
          timestamp,
        })
      );

      recordDiagnostic({
        endpoint,
        leagueId: meta.leagueId ?? null,
        season: meta.season ?? null,
        httpStatus: res.status,
        results,
        errors,
        timestamp,
      });

      if (errors.length > 0) {
        const msg = `API-Football errors: ${errors.join('; ')}`;
        const rateLimited = isRateLimitMessage(res.status, errors);
        if (rateLimited) {
          sharedStore.rateLimitUntilMs = Date.now() + RATE_LIMIT_COOLDOWN_MS;
        }
        recordApiError({
          endpoint,
          leagueId: meta.leagueId ?? null,
          season: meta.season ?? null,
          timestamp,
          httpStatus: rateLimited ? 429 : res.status,
          errors,
          results,
          message: msg,
        });
        return {
          ok: false,
          response: null,
          results,
          errors,
          httpStatus: rateLimited ? 429 : res.status,
          rateLimited,
          errorMessage: msg,
          timestamp,
        };
      }

      return {
        ok: true,
        response: (data.response ?? null) as T | null,
        results,
        errors: [],
        httpStatus: res.status,
        rateLimited: false,
        timestamp,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error calling API-Football';
      recordDiagnostic({
        endpoint,
        leagueId: meta.leagueId ?? null,
        season: meta.season ?? null,
        httpStatus: null,
        results: 0,
        errors: [msg],
        timestamp,
      });
      recordApiError({
        endpoint,
        leagueId: meta.leagueId ?? null,
        season: meta.season ?? null,
        timestamp,
        httpStatus: null,
        errors: [msg],
        results: null,
        message: msg,
      });
      return {
        ok: false,
        response: null,
        results: 0,
        errors: [msg],
        httpStatus: null,
        rateLimited: false,
        errorMessage: msg,
        timestamp,
      };
    }
  });
}

export function mapApiFootballStatus(shortStatus: string): MatchStatus {
  const code = (shortStatus || '').toUpperCase();
  if (LIVE_STATUS_CODES.has(code)) return 'LIVE';
  if (FINISHED_STATUS_CODES.has(code)) return 'FINISHED';
  if (POSTPONED_STATUS_CODES.has(code)) return 'POSTPONED';
  return 'UPCOMING';
}

function mapPositionCode(pos?: string | null): 'GK' | 'DEF' | 'MID' | 'FWD' {
  const p = (pos || '').toUpperCase();
  if (p.startsWith('G')) return 'GK';
  if (p.startsWith('D')) return 'DEF';
  if (p.startsWith('F') || p.startsWith('A')) return 'FWD';
  return 'MID';
}

function mapFixtureEvents(
  items: ApiFootballEventItem[] | undefined,
  homeTeamId: number
): MatchEvent[] | undefined {
  if (!Array.isArray(items) || items.length === 0) return undefined;
  const mapped: MatchEvent[] = [];

  items.forEach((ev, index) => {
    const typeRaw = (ev.type || '').toLowerCase();
    const detailRaw = (ev.detail || '').toLowerCase();
    let type: MatchEvent['type'] | null = null;
    if (typeRaw === 'goal') type = 'goal';
    else if (typeRaw === 'card' && detailRaw.includes('red')) type = 'red';
    else if (typeRaw === 'card') type = 'yellow';
    else if (typeRaw === 'subst') type = 'sub';
    else if (typeRaw === 'var') type = 'var';

    if (!type || !ev.player?.name) return;

    mapped.push({
      id: `af-ev-${index}-${ev.time?.elapsed ?? 0}`,
      minute: ev.time?.elapsed ?? 0,
      extraMinute: ev.time?.extra ?? undefined,
      teamSide: ev.team?.id === homeTeamId ? 'home' : 'away',
      type,
      playerName: ev.player.name,
      playerId: ev.player.id ? `af-player-${ev.player.id}` : undefined,
      assistName: ev.assist?.name || undefined,
      detail: ev.detail ? { ar: ev.detail, fr: ev.detail, en: ev.detail } : undefined,
    });
  });

  return mapped.length > 0 ? mapped : undefined;
}

function mapFixtureLineups(
  lineups: ApiFootballLineupItem[] | undefined,
  homeTeamId: number,
  awayTeamId: number
): Match['lineups'] | undefined {
  if (!Array.isArray(lineups) || lineups.length < 2) return undefined;
  const home = lineups.find((l) => l.team?.id === homeTeamId) || lineups[0];
  const away = lineups.find((l) => l.team?.id === awayTeamId) || lineups[1];
  if (!home || !away) return undefined;

  const mapPlayers = (
    list: ApiFootballLineupItem['startXI'],
    prefix: string
  ): LineupPlayer[] =>
    (list || [])
      .filter((entry) => Boolean(entry.player?.name))
      .map((entry, idx) => ({
        id: entry.player?.id ? `af-player-${entry.player.id}` : `${prefix}-${idx}`,
        number: entry.player?.number ?? 0,
        name: entry.player?.name || '',
        position: mapPositionCode(entry.player?.pos),
      }));

  const homeStarters = mapPlayers(home.startXI, 'hs');
  const awayStarters = mapPlayers(away.startXI, 'as');
  if (homeStarters.length === 0 && awayStarters.length === 0) return undefined;

  return {
    homeFormation: home.formation || '4-3-3',
    awayFormation: away.formation || '4-3-3',
    homeStarters,
    awayStarters,
    homeSubstitutes: mapPlayers(home.substitutes, 'hb'),
    awaySubstitutes: mapPlayers(away.substitutes, 'ab'),
  };
}

function mapFixtureStats(
  groups: ApiFootballStatisticGroup[] | undefined,
  homeTeamId: number,
  awayTeamId: number
): MatchStat[] | undefined {
  if (!Array.isArray(groups) || groups.length < 2) return undefined;
  const home = groups.find((g) => g.team?.id === homeTeamId) || groups[0];
  const away = groups.find((g) => g.team?.id === awayTeamId) || groups[1];
  if (!home?.statistics || !away?.statistics) return undefined;

  const awayMap = new Map(
    away.statistics.map((s) => [s.type || '', s.value ?? 0])
  );
  const stats: MatchStat[] = [];

  for (const item of home.statistics) {
    if (!item.type) continue;
    const homeVal = item.value ?? 0;
    const awayVal = awayMap.get(item.type) ?? 0;
    const homeNum = Number.parseFloat(String(homeVal).replace('%', ''));
    const awayNum = Number.parseFloat(String(awayVal).replace('%', ''));
    const sum = !Number.isNaN(homeNum) && !Number.isNaN(awayNum) ? homeNum + awayNum : 0;

    stats.push({
      key: item.type.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      label: { ar: item.type, fr: item.type, en: item.type },
      home: homeVal,
      away: awayVal,
      homePercent: sum > 0 ? Math.round((homeNum / sum) * 100) : 50,
      awayPercent: sum > 0 ? Math.round((awayNum / sum) * 100) : 50,
    });
  }

  return stats.length > 0 ? stats : undefined;
}

export function mapApiFootballFixtures(
  items: ApiFootballFixtureItem[],
  filter?: { leagueId?: number; season?: number }
): Match[] {
  const mapped: Match[] = [];

  for (const item of items) {
    if (!item?.fixture?.id || !item?.league?.id || !item?.teams?.home?.id || !item?.teams?.away?.id) {
      continue;
    }

    if (filter?.leagueId !== undefined && item.league.id !== filter.leagueId) {
      continue;
    }

    if (
      filter?.season !== undefined &&
      item.league.season !== undefined &&
      item.league.season !== filter.season
    ) {
      continue;
    }

    const slug = LEAGUE_ID_TO_SLUG.get(item.league.id);
    if (!slug) continue;

    const shortStatus = (item.fixture.status?.short || 'NS').toUpperCase();
    const status = mapApiFootballStatus(shortStatus);
    const rawKickoffDate = item.fixture.date;
    const hasExplicitTimezone =
      typeof rawKickoffDate === 'string' &&
      /([Zz]|[+-]\d{2}:?\d{2})$/.test(rawKickoffDate.trim()) &&
      !Number.isNaN(Date.parse(rawKickoffDate));
    const kickoffIso = hasExplicitTimezone
      ? rawKickoffDate
      : toMoroccoIsoWithOffset(rawKickoffDate);
    const baseLeague = LEAGUES.find((l) => l.id === item.league.id);
    const accent = baseLeague?.accentColor || '#931800';
    const country = baseLeague?.country || { ar: '', fr: '', en: '' };

    mapped.push({
      id: `af-${item.fixture.id}`,
      leagueSlug: slug,
      leagueId: item.league.id,
      date: getMoroccoDateString(kickoffIso),
      kickoffIso,
      kickoffTime: getMoroccoTime24(kickoffIso),
      status,
      statusCode: shortStatus,
      season: item.league.season,
      minute: item.fixture.status?.elapsed ?? null,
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
        primaryColor: accent,
        secondaryColor: '#ffffff',
        country,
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
        country,
        leagueSlug: slug,
      },
      homeScore: item.goals?.home ?? null,
      awayScore: item.goals?.away ?? null,
      halftimeScore:
        item.score?.halftime?.home != null && item.score?.halftime?.away != null
          ? { home: item.score.halftime.home, away: item.score.halftime.away }
          : null,
      events: mapFixtureEvents(item.events, item.teams.home.id),
      lineups: mapFixtureLineups(item.lineups, item.teams.home.id, item.teams.away.id),
      stats: mapFixtureStats(item.statistics, item.teams.home.id, item.teams.away.id),
    });
  }

  return mapped.sort(compareByMoroccoKickoff);
}

/**
 * Selects the active season independently for a competition from /leagues?id={leagueId}.
 * Never silently downgrades or clamps to 2024.
 */
export async function getCurrentSeason(leagueId: number): Promise<{
  season: number | null;
  availableSeasons: number[];
  leagueName?: string;
  countryName?: string;
  source: DataSource;
  error?: string;
  updatedAt: string;
}> {
  const endpoint = `/leagues?id=${encodeURIComponent(String(leagueId))}`;
  const cacheKey = buildCacheKey('/leagues', { leagueId });

  const cachedSeason = seasonCache.get(leagueId);
  if (cachedSeason && Date.now() <= cachedSeason.expiresAt) {
    return {
      season: cachedSeason.data.activeSeason,
      availableSeasons: cachedSeason.data.availableSeasons,
      leagueName: cachedSeason.data.leagueName,
      countryName: cachedSeason.data.countryName,
      source: cachedSeason.data.source,
      error: cachedSeason.data.error,
      updatedAt: cachedSeason.data.updatedAt,
    };
  }

  const edgeSeason = await getCachedWithEdge<ResolvedLeagueSeasons>(cacheKey, {
    endpoint: '/leagues',
    leagueId,
    season: null,
  });
  if (edgeSeason.fresh) {
    seasonCache.set(leagueId, {
      data: edgeSeason.fresh.data,
      expiresAt: edgeSeason.fresh.expiresAt,
    });
    return {
      season: edgeSeason.fresh.data.activeSeason,
      availableSeasons: edgeSeason.fresh.data.availableSeasons,
      leagueName: edgeSeason.fresh.data.leagueName,
      countryName: edgeSeason.fresh.data.countryName,
      source: edgeSeason.fresh.source,
      error: edgeSeason.fresh.data.error,
      updatedAt: edgeSeason.fresh.updatedAt,
    };
  }

  const stale = edgeSeason.stale;
  const apiKeyStatus = await getServerSecretStatus('API_FOOTBALL_KEY');

  if (!apiKeyStatus.configured) {
    const error = 'API_FOOTBALL_KEY is not configured on the server.';
    return {
      season: stale?.data.activeSeason ?? null,
      availableSeasons: stale?.data.availableSeasons ?? [],
      leagueName: stale?.data.leagueName,
      countryName: stale?.data.countryName,
      source: stale ? 'cache' : 'unavailable',
      error,
      updatedAt: stale?.updatedAt ?? new Date().toISOString(),
    };
  }

  if (isQuotaExhaustedOrLow()) {
    const error = `Daily API quota is low (${quotaState.remaining} remaining).`;
    return {
      season: stale?.data.activeSeason ?? null,
      availableSeasons: stale?.data.availableSeasons ?? [],
      leagueName: stale?.data.leagueName,
      countryName: stale?.data.countryName,
      source: stale ? 'cache' : 'unavailable',
      error,
      updatedAt: stale?.updatedAt ?? new Date().toISOString(),
    };
  }

  const res = await callApiFootball<ApiFootballLeagueResponseItem[]>(endpoint, {
    leagueId,
    season: null,
  });

  if (res.ok && Array.isArray(res.response) && res.response.length > 0) {
    const matchedLeague =
      res.response.find((entry) => entry.league?.id === leagueId) || res.response[0];

    if (matchedLeague?.league?.id === leagueId) {
      const rawSeasons = (matchedLeague.seasons || []).filter(
        (s): s is { year: number; start?: string; end?: string; current?: boolean } =>
          typeof s?.year === 'number'
      );

      const availableSeasons = Array.from(new Set(rawSeasons.map((s) => s.year))).sort(
        (a, b) => a - b
      );

      const moroccoToday = getMoroccoDateString();
      const currentMarked = rawSeasons.find((s) => s.current === true);
      const dateCovering = rawSeasons.find(
        (s) => s.start && s.end && moroccoToday >= s.start && moroccoToday <= s.end
      );
      const latestAvailable =
        availableSeasons.length > 0 ? availableSeasons[availableSeasons.length - 1] : null;

      const activeSeason = currentMarked?.year ?? dateCovering?.year ?? latestAvailable;
      const resolved: ResolvedLeagueSeasons = {
        leagueId,
        leagueName: matchedLeague.league.name || '',
        countryName: matchedLeague.country?.name || '',
        availableSeasons,
        activeSeason,
        source: activeSeason !== null ? 'api-football' : 'unavailable',
        updatedAt: res.timestamp,
        error:
          activeSeason === null
            ? `API-Football returned no seasons for league ID ${leagueId}.`
            : undefined,
      };

      if (activeSeason !== null) {
        seasonCache.set(leagueId, {
          data: resolved,
          expiresAt: Date.now() + FOOTBALL_CONFIG.CACHE_TTL.SEASON_MS,
        });
        await setCachedWithEdge(cacheKey, resolved, FOOTBALL_CONFIG.CACHE_TTL.SEASON_MS, 'api-football', {
          endpoint: '/leagues',
          leagueId,
          season: null,
        });
      }

      return {
        season: resolved.activeSeason,
        availableSeasons: resolved.availableSeasons,
        leagueName: resolved.leagueName,
        countryName: resolved.countryName,
        source: resolved.source,
        error: resolved.error,
        updatedAt: resolved.updatedAt,
      };
    }
  }

  if (stale) {
    return {
      season: stale.data.activeSeason,
      availableSeasons: stale.data.availableSeasons,
      leagueName: stale.data.leagueName,
      countryName: stale.data.countryName,
      source: 'cache',
      error: res.errorMessage,
      updatedAt: stale.updatedAt,
    };
  }

  return {
    season: null,
    availableSeasons: [],
    source: 'unavailable',
    error: res.errorMessage || `Unable to retrieve league ${leagueId} seasons from API-Football.`,
    updatedAt: res.timestamp,
  };
}

/**
 * Fetches fixtures for a Morocco date (YYYY-MM-DD) using ?date=YYYY-MM-DD&timezone=Africa/Casablanca.
 * Never returns generated mock/demo matches.
 */
export async function getMatchesByDate(dateInput?: string): Promise<{
  date: string;
  matches: Match[];
  source: DataSource;
  delayed: boolean;
  unavailable: boolean;
  error?: string;
  remainingQuota: number | null;
  updatedAt: string;
}> {
  const date = dateInput || getMoroccoDateString();
  const endpoint = `/fixtures?date=${encodeURIComponent(date)}&timezone=${encodeURIComponent(
    FOOTBALL_CONFIG.TIMEZONE
  )}`;
  const cacheKey = buildCacheKey('/fixtures', {
    date,
    timezone: FOOTBALL_CONFIG.TIMEZONE,
  });

  const { fresh: cached, stale } = await getCachedWithEdge<Match[]>(cacheKey, {
    endpoint: '/fixtures',
    leagueId: null,
    season: null,
  });
  if (cached) {
    return {
      date,
      matches: cached.data,
      source: cached.source,
      delayed: cached.source === 'unavailable',
      unavailable: cached.source === 'unavailable',
      remainingQuota: quotaState.remaining,
      updatedAt: cached.updatedAt,
    };
  }

  const apiKeyStatus = await getServerSecretStatus('API_FOOTBALL_KEY');
  if (!apiKeyStatus.configured) {
    return {
      date,
      matches: stale?.data ?? [],
      source: stale ? 'cache' : 'unavailable',
      delayed: true,
      unavailable: !stale,
      error: 'API_FOOTBALL_KEY is not configured on the server.',
      remainingQuota: quotaState.remaining,
      updatedAt: stale?.updatedAt ?? new Date().toISOString(),
    };
  }

  const apiRes = await callApiFootball<ApiFootballFixtureItem[]>(endpoint);

  if (apiRes.ok && Array.isArray(apiRes.response)) {
    const mapped = mapApiFootballFixtures(apiRes.response);
    await setCachedWithEdge(
      cacheKey,
      mapped,
      FOOTBALL_CONFIG.CACHE_TTL.FIXTURES_BY_DATE_MS,
      'api-football',
      { endpoint: '/fixtures', leagueId: null, season: null }
    );
    indexMatchesInCache(
      mapped,
      FOOTBALL_CONFIG.CACHE_TTL.FIXTURES_BY_DATE_MS,
      'api-football'
    );

    if (date === getMoroccoDateString()) {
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
      unavailable: false,
      remainingQuota: quotaState.remaining,
      updatedAt: apiRes.timestamp,
    };
  }

  if (stale) {
    return {
      date,
      matches: stale.data,
      source: 'cache',
      delayed: true,
      unavailable: false,
      error: apiRes.errorMessage || 'Unable to refresh fixtures from API-Football.',
      remainingQuota: quotaState.remaining,
      updatedAt: stale.updatedAt,
    };
  }

  return {
    date,
    matches: [],
    source: 'unavailable',
    delayed: true,
    unavailable: true,
    error: apiRes.errorMessage || 'Fixtures unavailable from API-Football.',
    remainingQuota: quotaState.remaining,
    updatedAt: apiRes.timestamp,
  };
}

/**
 * Fetches live matches in ONE shared server request (/fixtures?live=all&timezone=Africa/Casablanca).
 * Never returns generated mock/demo matches.
 */
export async function getLiveMatches(): Promise<{
  matches: Match[];
  source: DataSource;
  delayed: boolean;
  unavailable: boolean;
  pollingPaused: boolean;
  inLiveWindow: boolean;
  error?: string;
  remainingQuota: number | null;
  updatedAt: string;
}> {
  const today = getMoroccoDateString();
  const endpoint = `/fixtures?live=all&timezone=${encodeURIComponent(FOOTBALL_CONFIG.TIMEZONE)}`;
  const liveCacheKey = buildCacheKey('/fixtures', {
    live: 'all',
    timezone: FOOTBALL_CONFIG.TIMEZONE,
  });

  const { fresh: cachedLive, stale: staleLive } = await getCachedWithEdge<Match[]>(liveCacheKey, {
    endpoint: '/fixtures-live',
    leagueId: null,
    season: null,
  });
  if (cachedLive) {
    return {
      matches: cachedLive.data,
      source: cachedLive.source,
      delayed: false,
      unavailable: cachedLive.source === 'unavailable',
      pollingPaused: isQuotaExhaustedOrLow(),
      inLiveWindow: cachedLive.data.length > 0,
      remainingQuota: quotaState.remaining,
      updatedAt: cachedLive.updatedAt,
    };
  }

  if (isQuotaExhaustedOrLow()) {
    console.warn(
      `[API-Football] Live polling paused: remaining quota (${quotaState.remaining}) < ${FOOTBALL_CONFIG.RATE_LIMIT.MIN_REMAINING_FOR_LIVE_POLL}`
    );
    return {
      matches: staleLive?.data ?? [],
      source: staleLive ? 'cache' : 'unavailable',
      delayed: true,
      unavailable: !staleLive,
      pollingPaused: true,
      inLiveWindow: true,
      error: `Daily API quota is low (${quotaState.remaining} remaining).`,
      remainingQuota: quotaState.remaining,
      updatedAt: staleLive?.updatedAt ?? new Date().toISOString(),
    };
  }

  const yesterday = shiftMoroccoDate(today, -1);
  const todayFixtures = await getMatchesByDate(today);
  let inWindow = todayFixtures.matches.some((m) => isMatchInLiveWindow(m));
  let yesterdayFixtures: Awaited<ReturnType<typeof getMatchesByDate>> | null = null;

  if (!inWindow) {
    yesterdayFixtures = await getMatchesByDate(yesterday);
    inWindow = yesterdayFixtures.matches.some((m) => isMatchInLiveWindow(m));
  }

  if (!inWindow) {
    const bothUnavailable =
      todayFixtures.unavailable && Boolean(yesterdayFixtures?.unavailable);
    return {
      matches: [],
      source: bothUnavailable ? 'unavailable' : 'api-football',
      delayed: bothUnavailable,
      unavailable: bothUnavailable,
      pollingPaused: false,
      inLiveWindow: false,
      error: bothUnavailable ? todayFixtures.error : undefined,
      remainingQuota: quotaState.remaining,
      updatedAt: todayFixtures.updatedAt,
    };
  }

  const apiKeyStatus = await getServerSecretStatus('API_FOOTBALL_KEY');
  if (!apiKeyStatus.configured) {
    return {
      matches: staleLive?.data ?? [],
      source: staleLive ? 'cache' : 'unavailable',
      delayed: true,
      unavailable: !staleLive,
      pollingPaused: false,
      inLiveWindow: true,
      error: 'API_FOOTBALL_KEY is not configured on the server.',
      remainingQuota: quotaState.remaining,
      updatedAt: staleLive?.updatedAt ?? new Date().toISOString(),
    };
  }

  const apiRes = await callApiFootball<ApiFootballFixtureItem[]>(endpoint);

  if (apiRes.ok && Array.isArray(apiRes.response)) {
    const liveMatches = mapApiFootballFixtures(apiRes.response);
    await setCachedWithEdge(
      liveCacheKey,
      liveMatches,
      FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS,
      'api-football',
      { endpoint: '/fixtures-live', leagueId: null, season: null }
    );
    indexMatchesInCache(liveMatches, FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS, 'api-football');

    if (liveMatches.length > 0) {
      const liveById = new Map(liveMatches.map((m) => [m.id, m]));
      for (const dateStr of [today, yesterday]) {
        const dateKey = buildCacheKey('/fixtures', {
          date: dateStr,
          timezone: FOOTBALL_CONFIG.TIMEZONE,
        });
        const existingDateCache =
          getCached<Match[]>(dateKey, { endpoint: '/fixtures', leagueId: null, season: null }) ||
          getStaleCached<Match[]>(dateKey, { endpoint: '/fixtures', leagueId: null, season: null });
        if (existingDateCache) {
          const merged = existingDateCache.data.map((m) => liveById.get(m.id) ?? m);
          await setCachedWithEdge(
            dateKey,
            merged,
            FOOTBALL_CONFIG.CACHE_TTL.FIXTURES_BY_DATE_MS,
            'api-football',
            { endpoint: '/fixtures', leagueId: null, season: null }
          );
        }
      }
    }

    return {
      matches: liveMatches,
      source: 'api-football',
      delayed: false,
      unavailable: false,
      pollingPaused: isQuotaExhaustedOrLow(),
      inLiveWindow: true,
      remainingQuota: quotaState.remaining,
      updatedAt: apiRes.timestamp,
    };
  }

  if (staleLive) {
    return {
      matches: staleLive.data,
      source: 'cache',
      delayed: true,
      unavailable: false,
      pollingPaused: isQuotaExhaustedOrLow(),
      inLiveWindow: true,
      error: apiRes.errorMessage || 'Unable to refresh live scores from API-Football.',
      remainingQuota: quotaState.remaining,
      updatedAt: staleLive.updatedAt,
    };
  }

  return {
    matches: [],
    source: 'unavailable',
    delayed: true,
    unavailable: true,
    pollingPaused: isQuotaExhaustedOrLow(),
    inLiveWindow: true,
    error: apiRes.errorMessage || 'Live scores temporarily unavailable from API-Football.',
    remainingQuota: quotaState.remaining,
    updatedAt: apiRes.timestamp,
  };
}

export async function getMatchById(id: string): Promise<Match | null> {
  const cacheKey = `match:${id}`;
  const cached = getCached<Match>(cacheKey, { endpoint: '/fixtures' });
  if (cached && cached.source === 'api-football') return cached.data;

  // Only inspect real API-Football cached fixture lists
  for (const [key, entry] of freshCache.entries()) {
    if (!key.startsWith('endpoint=/fixtures|')) continue;
    if (entry.source !== 'api-football' || !Array.isArray(entry.data)) continue;
    const found = (entry.data as Match[]).find((m) => m.id === id);
    if (found && (!found.events || !found.lineups)) {
      // Fall through for `af-*` to enrich details if API key is configured
      break;
    }
    if (found) return found;
  }

  const afMatch = id.match(/^af-(\d+)$/);
  if (afMatch) {
    const singleKey = buildCacheKey('/fixtures', {
      id: afMatch[1],
      timezone: FOOTBALL_CONFIG.TIMEZONE,
    });
    const edgeSingle = await getCachedWithEdge<Match>(singleKey, {
      endpoint: '/fixtures-single',
      leagueId: null,
      season: null,
    });
    if (edgeSingle.fresh) return edgeSingle.fresh.data;

    const apiKeyStatus = await getServerSecretStatus('API_FOOTBALL_KEY');
    if (apiKeyStatus.configured && !isQuotaExhaustedOrLow()) {
      const endpoint = `/fixtures?id=${encodeURIComponent(afMatch[1])}&timezone=${encodeURIComponent(
        FOOTBALL_CONFIG.TIMEZONE
      )}`;
      const apiRes = await callApiFootball<ApiFootballFixtureItem[]>(endpoint);
      if (apiRes.ok && Array.isArray(apiRes.response)) {
        const mapped = mapApiFootballFixtures(apiRes.response);
        if (mapped[0]) {
          await setCachedWithEdge(
            singleKey,
            mapped[0],
            FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS,
            'api-football',
            { endpoint: '/fixtures-single', leagueId: null, season: null }
          );
          setCached(cacheKey, mapped[0], FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS, 'api-football', {
            endpoint: '/fixtures',
            leagueId: mapped[0].leagueId,
            season: mapped[0].season ?? null,
          });
          return mapped[0];
        }
      }
    }

    if (edgeSingle.stale) return edgeSingle.stale.data;
  }

  for (const [key, entry] of staleCache.entries()) {
    if (!key.startsWith('endpoint=/fixtures|')) continue;
    if (!Array.isArray(entry.data)) continue;
    const found = (entry.data as Match[]).find((m) => m.id === id);
    if (found) return found;
  }

  const staleMatch = getStaleCached<Match>(cacheKey, { endpoint: '/fixtures' });
  return staleMatch ? staleMatch.data : null;
}

function selectRelevantSeasonFixtures(matches: Match[]): Match[] {
  if (matches.length <= 40) return matches;
  const nowMs = Date.now();
  const live = matches.filter((m) => m.status === 'LIVE');
  const finished = matches
    .filter((m) => m.status === 'FINISHED' || m.status === 'POSTPONED')
    .filter((m) => Date.parse(m.kickoffIso) <= nowMs)
    .slice(-15);
  const upcoming = matches
    .filter((m) => m.status === 'UPCOMING')
    .slice(0, 20);
  const combined = [...finished, ...live, ...upcoming];
  return combined.length > 0 ? combined.sort(compareByMoroccoKickoff) : matches.slice(0, 40);
}

/**
 * Fetches verified league standings, top scorers, and fixtures strictly for the
 * independently resolved active season of that competition.
 * Never falls back to 2024 or mock/demo tables.
 */
export async function getLeagueStandings(leagueSlug: CompetitionSlug): Promise<{
  league: LeagueInfo;
  season: number | null;
  availableSeasons: number[];
  standings: StandingsRow[];
  topScorers: TopScorer[];
  fixtures: Match[];
  source: DataSource;
  delayed: boolean;
  unavailable: boolean;
  error?: string;
  sectionStatus: {
    standings: SectionStatus;
    topScorers: SectionStatus;
    fixtures: SectionStatus;
  };
  remainingQuota: number | null;
  updatedAt: string;
}> {
  return dedupeInFlight(`standings-bundle:${leagueSlug}`, async () => {
    const baseLeague = LEAGUES.find((l) => l.slug === leagueSlug) || LEAGUES[0];
    const seasonResult = await getCurrentSeason(baseLeague.id);
    const season = seasonResult.season;
    const availableSeasons = seasonResult.availableSeasons;
    const nowIso = new Date().toISOString();

    if (season === null) {
      const errMsg =
        seasonResult.error ||
        `Active season is currently unavailable for ${baseLeague.name.en} (League ID ${baseLeague.id}).`;
      const unavailableSection: SectionStatus = {
        ok: false,
        unavailable: true,
        source: 'unavailable',
        error: errMsg,
        updatedAt: seasonResult.updatedAt,
      };
      return {
        league: { ...baseLeague, season: null, availableSeasons },
        season: null,
        availableSeasons,
        standings: [],
        topScorers: [],
        fixtures: [],
        source: 'unavailable',
        delayed: true,
        unavailable: true,
        error: errMsg,
        sectionStatus: {
          standings: unavailableSection,
          topScorers: unavailableSection,
          fixtures: unavailableSection,
        },
        remainingQuota: quotaState.remaining,
        updatedAt: seasonResult.updatedAt,
      };
    }

    const bundleKey = buildCacheKey('/standings-bundle', {
      slug: baseLeague.slug,
      leagueId: baseLeague.id,
      season,
    });

    type BundlePayload = {
      season: number;
      availableSeasons: number[];
      standings: StandingsRow[];
      topScorers: TopScorer[];
      fixtures: Match[];
      sectionStatus: {
        standings: SectionStatus;
        topScorers: SectionStatus;
        fixtures: SectionStatus;
      };
      error?: string;
    };

    const { fresh: cachedBundle } = await getCachedWithEdge<BundlePayload>(bundleKey, {
      endpoint: '/standings-bundle',
      leagueId: baseLeague.id,
      season,
    });

    if (cachedBundle) {
      const anyOk =
        cachedBundle.data.sectionStatus.standings.ok ||
        cachedBundle.data.sectionStatus.topScorers.ok ||
        cachedBundle.data.sectionStatus.fixtures.ok;
      const anyDelayed =
        !anyOk ||
        cachedBundle.source === 'cache' ||
        cachedBundle.data.sectionStatus.standings.source === 'cache' ||
        cachedBundle.data.sectionStatus.topScorers.source === 'cache' ||
        cachedBundle.data.sectionStatus.fixtures.source === 'cache' ||
        cachedBundle.data.sectionStatus.standings.unavailable;
      return {
        league: {
          ...baseLeague,
          season: cachedBundle.data.season,
          availableSeasons: cachedBundle.data.availableSeasons,
        },
        season: cachedBundle.data.season,
        availableSeasons: cachedBundle.data.availableSeasons,
        standings: cachedBundle.data.standings,
        topScorers: cachedBundle.data.topScorers,
        fixtures: cachedBundle.data.fixtures,
        source: cachedBundle.source,
        delayed: anyDelayed,
        unavailable: !anyOk,
        error: cachedBundle.data.error,
        sectionStatus: cachedBundle.data.sectionStatus,
        remainingQuota: quotaState.remaining,
        updatedAt: cachedBundle.updatedAt,
      };
    }

  const standingsKey = buildCacheKey('/standings', { leagueId: baseLeague.id, season });
  const scorersKey = buildCacheKey('/players/topscorers', { leagueId: baseLeague.id, season });
  const fixturesKey = buildCacheKey('/fixtures', {
    leagueId: baseLeague.id,
    season,
    timezone: FOOTBALL_CONFIG.TIMEZONE,
  });

  let cachedApiKeyStatus: ServerSecretStatus | null = null;
  const hasApiKeyConfigured = async (): Promise<boolean> => {
    if (!cachedApiKeyStatus) {
      cachedApiKeyStatus = await getServerSecretStatus('API_FOOTBALL_KEY');
    }
    return cachedApiKeyStatus.configured;
  };

  // 1) Standings
  let standings: StandingsRow[] = [];
  let standingsStatus: SectionStatus;
  const cachedStandings = getCached<StandingsRow[]>(standingsKey, {
    endpoint: '/standings',
    leagueId: baseLeague.id,
    season,
  });

  if (cachedStandings) {
    standings = cachedStandings.data;
    standingsStatus = {
      ok: standings.length > 0,
      unavailable: standings.length === 0,
      source: cachedStandings.source,
      updatedAt: cachedStandings.updatedAt,
    };
  } else if (!(await hasApiKeyConfigured()) || isQuotaExhaustedOrLow()) {
    const staleS = getStaleCached<StandingsRow[]>(standingsKey, {
      endpoint: '/standings',
      leagueId: baseLeague.id,
      season,
    });
    const reason = !(await hasApiKeyConfigured())
      ? 'API_FOOTBALL_KEY is not configured on the server.'
      : `Daily API quota is low (${quotaState.remaining} remaining).`;
    standings = staleS?.data ?? [];
    standingsStatus = {
      ok: Boolean(staleS && staleS.data.length > 0),
      unavailable: !staleS || staleS.data.length === 0,
      source: staleS ? 'cache' : 'unavailable',
      error: reason,
      updatedAt: staleS?.updatedAt ?? nowIso,
    };
  } else {
    const standingsEndpoint = `/standings?league=${encodeURIComponent(
      String(baseLeague.id)
    )}&season=${encodeURIComponent(String(season))}`;
    const apiRes = await callApiFootball<
      Array<{
        league?: {
          id?: number;
          season?: number;
          standings?: ApiFootballStandingEntry[][];
        };
      }>
    >(standingsEndpoint, { leagueId: baseLeague.id, season });

    if (apiRes.ok && Array.isArray(apiRes.response) && apiRes.response.length > 0) {
      const matched = apiRes.response.find(
        (item) =>
          (item.league?.id === undefined || item.league.id === baseLeague.id) &&
          (item.league?.season === undefined || item.league.season === season)
      );
      const groups = matched?.league?.standings || [];
      const table = groups.length === 1 ? groups[0] : groups.flat();

      if (table.length > 0) {
        standings = table.map((row) => {
          const desc = (row.description || '').toLowerCase();
          const zone: StandingsRow['zone'] = desc.includes('relegation')
            ? 'relegation'
            : desc.includes('champions') || row.rank <= 4
              ? 'champions'
              : desc.includes('europa') ||
                  desc.includes('confederation') ||
                  desc.includes('conference')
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

        setCached(
          standingsKey,
          standings,
          FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS,
          'api-football',
          { endpoint: '/standings', leagueId: baseLeague.id, season }
        );
        standingsStatus = {
          ok: true,
          unavailable: false,
          source: 'api-football',
          updatedAt: apiRes.timestamp,
        };
      } else {
        const msg = `No standings rows returned for ${baseLeague.name.en} (season ${season}).`;
        standingsStatus = {
          ok: false,
          unavailable: true,
          source: 'unavailable',
          error: msg,
          updatedAt: apiRes.timestamp,
        };
      }
    } else {
      const staleS = getStaleCached<StandingsRow[]>(standingsKey, {
        endpoint: '/standings',
        leagueId: baseLeague.id,
        season,
      });
      if (staleS && staleS.data.length > 0) {
        standings = staleS.data;
        standingsStatus = {
          ok: true,
          unavailable: false,
          source: 'cache',
          error: apiRes.errorMessage,
          updatedAt: staleS.updatedAt,
        };
      } else {
        standingsStatus = {
          ok: false,
          unavailable: true,
          source: 'unavailable',
          error:
            apiRes.errorMessage ||
            `Standings unavailable for ${baseLeague.name.en} (season ${season}).`,
          updatedAt: apiRes.timestamp,
        };
      }
    }
  }

  // 2) Top Scorers (strictly verified for baseLeague.id + season)
  let topScorers: TopScorer[] = [];
  let topScorersStatus: SectionStatus;
  const cachedScorers = getCached<TopScorer[]>(scorersKey, {
    endpoint: '/players/topscorers',
    leagueId: baseLeague.id,
    season,
  });

  if (cachedScorers) {
    topScorers = cachedScorers.data;
    topScorersStatus = {
      ok: topScorers.length > 0,
      unavailable: topScorers.length === 0,
      source: cachedScorers.source,
      updatedAt: cachedScorers.updatedAt,
    };
  } else if (!(await hasApiKeyConfigured()) || isQuotaExhaustedOrLow()) {
    const staleSc = getStaleCached<TopScorer[]>(scorersKey, {
      endpoint: '/players/topscorers',
      leagueId: baseLeague.id,
      season,
    });
    topScorers = staleSc?.data ?? [];
    topScorersStatus = {
      ok: Boolean(staleSc && staleSc.data.length > 0),
      unavailable: !staleSc || staleSc.data.length === 0,
      source: staleSc ? 'cache' : 'unavailable',
      error: !(await hasApiKeyConfigured())
        ? 'API_FOOTBALL_KEY is not configured on the server.'
        : `Daily API quota is low (${quotaState.remaining} remaining).`,
      updatedAt: staleSc?.updatedAt ?? nowIso,
    };
  } else {
    const scorersEndpoint = `/players/topscorers?league=${encodeURIComponent(
      String(baseLeague.id)
    )}&season=${encodeURIComponent(String(season))}`;
    const apiRes = await callApiFootball<ApiFootballTopScorerItem[]>(scorersEndpoint, {
      leagueId: baseLeague.id,
      season,
    });

    if (apiRes.ok && Array.isArray(apiRes.response)) {
      const mappedScorers: TopScorer[] = [];
      for (const entry of apiRes.response) {
        if (!entry.player?.id || !entry.player?.name) continue;
        const stat = (entry.statistics || []).find(
          (s) =>
            (s.league?.id === undefined || s.league.id === baseLeague.id) &&
            (s.league?.season === undefined || s.league.season === season)
        );
        if (!stat || !stat.team?.id || !stat.team?.name) continue;

        const nat = entry.player.nationality || '';
        mappedScorers.push({
          rank: mappedScorers.length + 1,
          playerId: `af-player-${entry.player.id}`,
          playerName: entry.player.name,
          nationality: { ar: nat, fr: nat, en: nat },
          team: {
            id: `af-team-${stat.team.id}`,
            name: {
              ar: translateTeamName(stat.team.name, 'ar'),
              fr: stat.team.name,
              en: stat.team.name,
            },
            shortName: stat.team.name.slice(0, 3).toUpperCase(),
            logo: stat.team.logo,
            primaryColor: baseLeague.accentColor,
            secondaryColor: '#ffffff',
            country: baseLeague.country,
            leagueSlug: baseLeague.slug,
          },
          goals: stat.goals?.total ?? 0,
          assists: stat.goals?.assists ?? 0,
          appearances: stat.games?.appearences ?? 0,
        });
      }

      if (mappedScorers.length > 0) {
        topScorers = mappedScorers;
        setCached(
          scorersKey,
          topScorers,
          FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS,
          'api-football',
          { endpoint: '/players/topscorers', leagueId: baseLeague.id, season }
        );
        topScorersStatus = {
          ok: true,
          unavailable: false,
          source: 'api-football',
          updatedAt: apiRes.timestamp,
        };
      } else {
        topScorersStatus = {
          ok: false,
          unavailable: true,
          source: 'unavailable',
          error: `No top scorer data returned for ${baseLeague.name.en} (season ${season}).`,
          updatedAt: apiRes.timestamp,
        };
      }
    } else {
      const staleSc = getStaleCached<TopScorer[]>(scorersKey, {
        endpoint: '/players/topscorers',
        leagueId: baseLeague.id,
        season,
      });
      if (staleSc && staleSc.data.length > 0) {
        topScorers = staleSc.data;
        topScorersStatus = {
          ok: true,
          unavailable: false,
          source: 'cache',
          error: apiRes.errorMessage,
          updatedAt: staleSc.updatedAt,
        };
      } else {
        topScorersStatus = {
          ok: false,
          unavailable: true,
          source: 'unavailable',
          error:
            apiRes.errorMessage ||
            `Top scorers unavailable for ${baseLeague.name.en} (season ${season}).`,
          updatedAt: apiRes.timestamp,
        };
      }
    }
  }

  // 3) Fixtures strictly for (baseLeague.id, season) — never mixed across seasons
  let fixtures: Match[] = [];
  let fixturesStatus: SectionStatus;
  const cachedFixtures = getCached<Match[]>(fixturesKey, {
    endpoint: '/fixtures',
    leagueId: baseLeague.id,
    season,
  });

  if (cachedFixtures) {
    fixtures = cachedFixtures.data;
    fixturesStatus = {
      ok: true,
      unavailable: false,
      source: cachedFixtures.source,
      updatedAt: cachedFixtures.updatedAt,
    };
  } else if (!(await hasApiKeyConfigured()) || isQuotaExhaustedOrLow()) {
    const staleFx = getStaleCached<Match[]>(fixturesKey, {
      endpoint: '/fixtures',
      leagueId: baseLeague.id,
      season,
    });
    fixtures = staleFx?.data ?? [];
    fixturesStatus = {
      ok: Boolean(staleFx),
      unavailable: !staleFx,
      source: staleFx ? 'cache' : 'unavailable',
      error: !(await hasApiKeyConfigured())
        ? 'API_FOOTBALL_KEY is not configured on the server.'
        : `Daily API quota is low (${quotaState.remaining} remaining).`,
      updatedAt: staleFx?.updatedAt ?? nowIso,
    };
  } else {
    const fixturesEndpoint = `/fixtures?league=${encodeURIComponent(
      String(baseLeague.id)
    )}&season=${encodeURIComponent(String(season))}&timezone=${encodeURIComponent(
      FOOTBALL_CONFIG.TIMEZONE
    )}`;
    const apiRes = await callApiFootball<ApiFootballFixtureItem[]>(fixturesEndpoint, {
      leagueId: baseLeague.id,
      season,
    });

    if (apiRes.ok && Array.isArray(apiRes.response)) {
      const strictSeasonFixtures = mapApiFootballFixtures(apiRes.response, {
        leagueId: baseLeague.id,
        season,
      });
      fixtures = selectRelevantSeasonFixtures(strictSeasonFixtures);
      setCached(
        fixturesKey,
        fixtures,
        FOOTBALL_CONFIG.CACHE_TTL.FIXTURES_BY_DATE_MS,
        'api-football',
        { endpoint: '/fixtures', leagueId: baseLeague.id, season }
      );
      indexMatchesInCache(
        fixtures,
        FOOTBALL_CONFIG.CACHE_TTL.FIXTURES_BY_DATE_MS,
        'api-football'
      );
      fixturesStatus = {
        ok: true,
        unavailable: false,
        source: 'api-football',
        updatedAt: apiRes.timestamp,
      };
    } else {
      const staleFx = getStaleCached<Match[]>(fixturesKey, {
        endpoint: '/fixtures',
        leagueId: baseLeague.id,
        season,
      });
      if (staleFx) {
        fixtures = staleFx.data;
        fixturesStatus = {
          ok: true,
          unavailable: false,
          source: 'cache',
          error: apiRes.errorMessage,
          updatedAt: staleFx.updatedAt,
        };
      } else {
        fixturesStatus = {
          ok: false,
          unavailable: true,
          source: 'unavailable',
          error:
            apiRes.errorMessage ||
            `Fixtures unavailable for ${baseLeague.name.en} (season ${season}).`,
          updatedAt: apiRes.timestamp,
        };
      }
    }
  }

  const sectionStatus = {
    standings: standingsStatus,
    topScorers: topScorersStatus,
    fixtures: fixturesStatus,
  };

  const anyOk = standingsStatus.ok || topScorersStatus.ok || fixturesStatus.ok;
  const anyDelayed =
    standingsStatus.source === 'cache' ||
    topScorersStatus.source === 'cache' ||
    fixturesStatus.source === 'cache' ||
    standingsStatus.unavailable;

  const overallSource: DataSource = !anyOk
    ? 'unavailable'
    : standingsStatus.source === 'cache' ||
        topScorersStatus.source === 'cache' ||
        fixturesStatus.source === 'cache'
      ? 'cache'
      : 'api-football';

  const primaryError =
    standingsStatus.error || topScorersStatus.error || fixturesStatus.error || undefined;

  const bundlePayload: BundlePayload = {
    season,
    availableSeasons,
    standings,
    topScorers,
    fixtures,
    sectionStatus,
    error: primaryError,
  };

  // Cache full bundle for 6h if standings succeeded from API, else short 5m cooldown
  const bundleTtl = standingsStatus.ok
    ? FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS
    : FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS;
  await setCachedWithEdge(bundleKey, bundlePayload, bundleTtl, overallSource, {
    endpoint: '/standings-bundle',
    leagueId: baseLeague.id,
    season,
  });

  return {
    league: { ...baseLeague, season, availableSeasons },
    season,
    availableSeasons,
    standings,
    topScorers,
    fixtures,
    source: overallSource,
    delayed: anyDelayed,
    unavailable: !anyOk,
    error: primaryError,
    sectionStatus,
    remainingQuota: quotaState.remaining,
    updatedAt: nowIso,
  };
  });
}

function findCachedTeamAndMatches(teamId: string): {
  team: TeamSummary | null;
  matches: Match[];
} {
  let team: TeamSummary | null = null;
  const matchMap = new Map<string, Match>();

  const scanCache = (cache: Map<string, CacheEntry<unknown>>) => {
    for (const [key, entry] of cache.entries()) {
      if (entry.source !== 'api-football') continue;
      if (key.startsWith('endpoint=/teams|') && entry.data && typeof entry.data === 'object') {
        const payload = entry.data as { team?: TeamSummary; matches?: Match[] };
        if (payload.team?.id === teamId) {
          if (!team) team = payload.team;
          for (const m of payload.matches || []) {
            matchMap.set(m.id, m);
          }
        }
      }
      if (key.startsWith('endpoint=/standings|') && Array.isArray(entry.data)) {
        for (const row of entry.data as StandingsRow[]) {
          if (row.team.id === teamId && !team) {
            team = { ...row.team, recentForm: row.form };
          }
        }
      }
      if (key.startsWith('endpoint=/fixtures|') && Array.isArray(entry.data)) {
        for (const m of entry.data as Match[]) {
          if (m.homeTeam.id === teamId) {
            if (!team) team = m.homeTeam;
            matchMap.set(m.id, m);
          } else if (m.awayTeam.id === teamId) {
            if (!team) team = m.awayTeam;
            matchMap.set(m.id, m);
          }
        }
      }
    }
  };

  scanCache(freshCache);
  scanCache(staleCache);

  return {
    team,
    matches: Array.from(matchMap.values()).sort(compareByMoroccoKickoff),
  };
}

export interface TeamDetailResult {
  status: 'ok' | 'not_found' | 'rate_limited' | 'unavailable';
  team: TeamSummary | null;
  squad: PlayerProfile[];
  matches: Match[];
  source: DataSource;
  delayed: boolean;
  rateLimited: boolean;
  error?: string;
}

export interface PlayerDetailResult {
  status: 'ok' | 'not_found' | 'rate_limited' | 'unavailable';
  player: PlayerProfile | null;
  team: TeamSummary | null;
  recentMatches: Match[];
  source: DataSource;
  delayed: boolean;
  rateLimited: boolean;
  error?: string;
}

export async function getTeamDetailResult(id: string): Promise<TeamDetailResult> {
  const afMatch = id.match(/^af-team-(\d+)$/);
  if (!afMatch) {
    return {
      status: 'not_found',
      team: null,
      squad: [],
      matches: [],
      source: 'unavailable',
      delayed: false,
      rateLimited: false,
    };
  }

  return dedupeInFlight(`team-detail:${id}`, async () => {
    const teamNumericId = afMatch[1];
    const cacheKey = buildCacheKey('/teams', { id });
    type CachedTeamPayload = {
      team: TeamSummary;
      squad: PlayerProfile[];
      matches: Match[];
    };

    const { fresh: cached, stale: staleTeam } = await getCachedWithEdge<CachedTeamPayload>(
      cacheKey,
      { endpoint: '/teams', leagueId: null, season: null }
    );
    if (cached) {
      return {
        status: 'ok',
        team: cached.data.team,
        squad: cached.data.squad,
        matches: cached.data.matches,
        source: 'api-football',
        delayed: false,
        rateLimited: false,
      };
    }

    const cachedEntities = findCachedTeamAndMatches(id);
    let team: TeamSummary | null = cachedEntities.team ?? staleTeam?.data.team ?? null;
    let matches: Match[] =
      cachedEntities.matches.length > 0 ? cachedEntities.matches : staleTeam?.data.matches ?? [];
    let squad: PlayerProfile[] = staleTeam?.data.squad ?? [];

    const apiKeyStatus = await getServerSecretStatus('API_FOOTBALL_KEY');
    if (!apiKeyStatus.configured || isQuotaExhaustedOrLow()) {
      const reason = !apiKeyStatus.configured
        ? 'API_FOOTBALL_KEY is not configured on the server.'
        : `Daily API quota is low (${quotaState.remaining} remaining).`;
      if (team) {
        return {
          status: 'ok',
          team,
          squad,
          matches,
          source: 'cache',
          delayed: true,
          rateLimited: false,
          error: reason,
        };
      }
      return {
        status: 'unavailable',
        team: null,
        squad: [],
        matches: [],
        source: 'unavailable',
        delayed: true,
        rateLimited: false,
        error: reason,
      };
    }

    const teamRes = await callApiFootball<
      Array<{
        team?: { id?: number; name?: string; logo?: string; founded?: number; country?: string };
        venue?: { name?: string };
      }>
    >(`/teams?id=${encodeURIComponent(teamNumericId)}`);

    if (!teamRes.ok) {
      if (team) {
        return {
          status: 'ok',
          team,
          squad,
          matches,
          source: 'cache',
          delayed: true,
          rateLimited: teamRes.rateLimited,
          error: teamRes.errorMessage,
        };
      }
      return {
        status: teamRes.rateLimited ? 'rate_limited' : 'unavailable',
        team: null,
        squad: [],
        matches: [],
        source: 'unavailable',
        delayed: true,
        rateLimited: teamRes.rateLimited,
        error: teamRes.errorMessage,
      };
    }

    const info = teamRes.response?.[0];
    if (!info?.team?.id || !info.team.name) {
      if (team) {
        return {
          status: 'ok',
          team,
          squad,
          matches,
          source: 'cache',
          delayed: true,
          rateLimited: false,
        };
      }
      return {
        status: 'not_found',
        team: null,
        squad: [],
        matches: [],
        source: 'unavailable',
        delayed: false,
        rateLimited: false,
      };
    }

    let resolvedLeagueSlug: CompetitionSlug =
      cachedEntities.team?.leagueSlug ??
      cachedEntities.matches[0]?.leagueSlug ??
      staleTeam?.data.team?.leagueSlug ??
      'premier-league';

    if (!cachedEntities.team && !cachedEntities.matches[0] && !staleTeam?.data.team) {
      const leaguesRes = await callApiFootball<ApiFootballLeagueResponseItem[]>(
        `/leagues?team=${encodeURIComponent(teamNumericId)}`
      );
      if (leaguesRes.ok && Array.isArray(leaguesRes.response)) {
        const tracked = leaguesRes.response.find(
          (entry) => entry.league?.id && LEAGUE_ID_TO_SLUG.has(entry.league.id)
        );
        if (tracked?.league?.id) {
          resolvedLeagueSlug = LEAGUE_ID_TO_SLUG.get(tracked.league.id) || resolvedLeagueSlug;
        }
      }
    }

    const country = info.team.country || '';
    team = {
      id,
      name: {
        ar: translateTeamName(info.team.name, 'ar'),
        fr: info.team.name,
        en: info.team.name,
      },
      shortName: info.team.name.slice(0, 3).toUpperCase(),
      logo: info.team.logo || cachedEntities.team?.logo,
      primaryColor: cachedEntities.team?.primaryColor || '#931800',
      secondaryColor: '#ffffff',
      country: { ar: country, fr: country, en: country },
      founded: info.team.founded,
      stadium: info.venue?.name
        ? { ar: info.venue.name, fr: info.venue.name, en: info.venue.name }
        : undefined,
      leagueSlug: resolvedLeagueSlug,
      recentForm: cachedEntities.team?.recentForm,
    };

    const squadKey = buildCacheKey('/players/squads', { id: teamNumericId });
    const { fresh: cachedSquad, stale: staleSquad } = await getCachedWithEdge<PlayerProfile[]>(
      squadKey,
      { endpoint: '/players/squads', leagueId: null, season: null }
    );
    if (cachedSquad) {
      squad = cachedSquad.data;
    } else {
      const squadRes = await callApiFootball<
        Array<{
          team?: { id?: number; name?: string };
          players?: Array<{
            id?: number;
            name?: string;
            age?: number | null;
            number?: number | null;
            position?: string | null;
          }>;
        }>
      >(`/players/squads?team=${encodeURIComponent(teamNumericId)}`);

      if (squadRes.ok && Array.isArray(squadRes.response) && squadRes.response[0]?.players) {
        squad = squadRes.response[0].players
          .filter(
            (
              p
            ): p is {
              id: number;
              name: string;
              age?: number | null;
              number?: number | null;
              position?: string | null;
            } => typeof p.id === 'number' && typeof p.name === 'string' && p.name.length > 0
          )
          .map((p) => ({
            id: `af-player-${p.id}`,
            name: { ar: p.name, fr: p.name, en: p.name },
            number: typeof p.number === 'number' ? p.number : 0,
            position: mapPositionCode(p.position),
            age: typeof p.age === 'number' ? p.age : 0,
            nationality: team?.country || { ar: '', fr: '', en: '' },
            heightCm: 0,
            preferredFoot: { ar: '', fr: '', en: '' },
            teamId: id,
            stats: {
              appearances: 0,
              goals: 0,
              assists: 0,
              yellowCards: 0,
              minutesPlayed: 0,
            },
            bio: {
              ar: `${p.name} — ${team?.name.ar ?? ''}`.trim(),
              fr: `${p.name} — ${team?.name.fr ?? ''}`.trim(),
              en: `${p.name} — ${team?.name.en ?? ''}`.trim(),
            },
          }));
        await setCachedWithEdge(
          squadKey,
          squad,
          FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS,
          'api-football',
          { endpoint: '/players/squads', leagueId: null, season: null }
        );
      } else if (staleSquad) {
        squad = staleSquad.data;
      }
    }

    if (matches.length === 0 && !isRateLimitCooldownActive()) {
      const today = getMoroccoDateString();
      const dateCandidates = [shiftMoroccoDate(today, -1), today, shiftMoroccoDate(today, 1)];
      const foundMatches = new Map<string, Match>();
      for (const d of dateCandidates) {
        const dayRes = await getMatchesByDate(d);
        for (const m of dayRes.matches) {
          if (m.homeTeam.id === id || m.awayTeam.id === id) {
            foundMatches.set(m.id, m);
          }
        }
      }
      matches = Array.from(foundMatches.values()).sort(compareByMoroccoKickoff);
    }

    const result = { team, squad, matches };
    await setCachedWithEdge(cacheKey, result, FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS, 'api-football', {
      endpoint: '/teams',
      leagueId: null,
      season: null,
    });
    return {
      status: 'ok',
      team,
      squad,
      matches,
      source: 'api-football',
      delayed: false,
      rateLimited: false,
    };
  });
}

export async function getTeamById(id: string): Promise<{
  team: TeamSummary;
  squad: PlayerProfile[];
  matches: Match[];
} | null> {
  const res = await getTeamDetailResult(id);
  if (!res.team) return null;
  return { team: res.team, squad: res.squad, matches: res.matches };
}

export async function getPlayerDetailResult(id: string): Promise<PlayerDetailResult> {
  const afMatch = id.match(/^af-player-(\d+)$/);
  if (!afMatch) {
    return {
      status: 'not_found',
      player: null,
      team: null,
      recentMatches: [],
      source: 'unavailable',
      delayed: false,
      rateLimited: false,
    };
  }

  return dedupeInFlight(`player-detail:${id}`, async () => {
    const playerNumericId = afMatch[1];
    const cacheKey = buildCacheKey('/players', { id });
    type CachedPlayerPayload = {
      player: PlayerProfile;
      team: TeamSummary | null;
      recentMatches: Match[];
    };

    const { fresh: cached, stale: stalePlayer } = await getCachedWithEdge<CachedPlayerPayload>(
      cacheKey,
      { endpoint: '/players', leagueId: null, season: null }
    );
    if (cached) {
      return {
        status: 'ok',
        player: cached.data.player,
        team: cached.data.team,
        recentMatches: cached.data.recentMatches,
        source: 'api-football',
        delayed: false,
        rateLimited: false,
      };
    }

    // 1) Check verified cached top scorers (fresh + stale)
    for (const pool of [freshCache, staleCache]) {
      for (const [key, entry] of pool.entries()) {
        if (!key.startsWith('endpoint=/players/topscorers|') || entry.source !== 'api-football') {
          continue;
        }
        const scorer = (entry.data as TopScorer[]).find((s) => s.playerId === id);
        if (scorer) {
          const cachedTeamData = findCachedTeamAndMatches(scorer.team.id);
          const result: CachedPlayerPayload = {
            player: {
              id,
              name: { ar: scorer.playerName, fr: scorer.playerName, en: scorer.playerName },
              number: 0,
              position: 'FWD',
              age: 0,
              nationality: scorer.nationality,
              heightCm: 0,
              preferredFoot: { ar: '', fr: '', en: '' },
              teamId: scorer.team.id,
              stats: {
                appearances: scorer.appearances,
                goals: scorer.goals,
                assists: scorer.assists,
                yellowCards: 0,
                minutesPlayed: 0,
              },
              bio: {
                ar: `${scorer.playerName} — ${scorer.team.name.ar}`,
                fr: `${scorer.playerName} — ${scorer.team.name.fr}`,
                en: `${scorer.playerName} — ${scorer.team.name.en}`,
              },
            },
            team: cachedTeamData.team ?? scorer.team,
            recentMatches: cachedTeamData.matches,
          };
          await setCachedWithEdge(cacheKey, result, FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS, 'api-football', {
            endpoint: '/players',
            leagueId: null,
            season: null,
          });
          return {
            status: 'ok',
            player: result.player,
            team: result.team,
            recentMatches: result.recentMatches,
            source: 'api-football',
            delayed: false,
            rateLimited: false,
          };
        }
      }
    }

    // 2) Check verified cached squad rosters (fresh + stale)
    for (const pool of [freshCache, staleCache]) {
      for (const [key, entry] of pool.entries()) {
        if (!key.startsWith('endpoint=/players/squads|') || entry.source !== 'api-football') {
          continue;
        }
        const found = (entry.data as PlayerProfile[]).find((p) => p.id === id);
        if (found) {
          const cachedTeamData = findCachedTeamAndMatches(found.teamId);
          const result: CachedPlayerPayload = {
            player: found,
            team: cachedTeamData.team,
            recentMatches: cachedTeamData.matches,
          };
          await setCachedWithEdge(cacheKey, result, FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS, 'api-football', {
            endpoint: '/players',
            leagueId: null,
            season: null,
          });
          return {
            status: 'ok',
            player: result.player,
            team: result.team,
            recentMatches: result.recentMatches,
            source: 'api-football',
            delayed: false,
            rateLimited: false,
          };
        }
      }
    }

    // 3) Query API-Football /players/profiles?player={id}
    const apiKeyStatus = await getServerSecretStatus('API_FOOTBALL_KEY');
    if (!apiKeyStatus.configured || isQuotaExhaustedOrLow()) {
      const reason = !apiKeyStatus.configured
        ? 'API_FOOTBALL_KEY is not configured on the server.'
        : `Daily API quota is low (${quotaState.remaining} remaining).`;
      if (stalePlayer) {
        return {
          status: 'ok',
          player: stalePlayer.data.player,
          team: stalePlayer.data.team,
          recentMatches: stalePlayer.data.recentMatches,
          source: 'cache',
          delayed: true,
          rateLimited: false,
          error: reason,
        };
      }
      return {
        status: 'unavailable',
        player: null,
        team: null,
        recentMatches: [],
        source: 'unavailable',
        delayed: true,
        rateLimited: false,
        error: reason,
      };
    }

    const profileRes = await callApiFootball<
      Array<{
        player?: {
          id?: number;
          name?: string;
          age?: number | null;
          nationality?: string | null;
          height?: string | null;
          number?: number | null;
          position?: string | null;
        };
      }>
    >(`/players/profiles?player=${encodeURIComponent(playerNumericId)}`);

    if (!profileRes.ok) {
      if (stalePlayer) {
        return {
          status: 'ok',
          player: stalePlayer.data.player,
          team: stalePlayer.data.team,
          recentMatches: stalePlayer.data.recentMatches,
          source: 'cache',
          delayed: true,
          rateLimited: profileRes.rateLimited,
          error: profileRes.errorMessage,
        };
      }
      return {
        status: profileRes.rateLimited ? 'rate_limited' : 'unavailable',
        player: null,
        team: null,
        recentMatches: [],
        source: 'unavailable',
        delayed: true,
        rateLimited: profileRes.rateLimited,
        error: profileRes.errorMessage,
      };
    }

    const item = profileRes.response?.[0];
    if (item?.player?.id && item.player.name) {
      const nat = item.player.nationality || '';
      const heightMatch = (item.player.height || '').match(/\d+/);
      const heightCm = heightMatch ? Number.parseInt(heightMatch[0], 10) : 0;
      const result: CachedPlayerPayload = {
        player: {
          id,
          name: { ar: item.player.name, fr: item.player.name, en: item.player.name },
          number: typeof item.player.number === 'number' ? item.player.number : 0,
          position: mapPositionCode(item.player.position),
          age: typeof item.player.age === 'number' ? item.player.age : 0,
          nationality: { ar: nat, fr: nat, en: nat },
          heightCm,
          preferredFoot: { ar: '', fr: '', en: '' },
          teamId: '',
          stats: {
            appearances: 0,
            goals: 0,
            assists: 0,
            yellowCards: 0,
            minutesPlayed: 0,
          },
          bio: {
            ar: nat ? `${item.player.name} — ${nat}` : item.player.name,
            fr: nat ? `${item.player.name} — ${nat}` : item.player.name,
            en: nat ? `${item.player.name} — ${nat}` : item.player.name,
          },
        },
        team: null,
        recentMatches: [],
      };
      await setCachedWithEdge(cacheKey, result, FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS, 'api-football', {
        endpoint: '/players',
        leagueId: null,
        season: null,
      });
      return {
        status: 'ok',
        player: result.player,
        team: null,
        recentMatches: [],
        source: 'api-football',
        delayed: false,
        rateLimited: false,
      };
    }

    if (stalePlayer) {
      return {
        status: 'ok',
        player: stalePlayer.data.player,
        team: stalePlayer.data.team,
        recentMatches: stalePlayer.data.recentMatches,
        source: 'cache',
        delayed: true,
        rateLimited: false,
      };
    }

    return {
      status: 'not_found',
      player: null,
      team: null,
      recentMatches: [],
      source: 'unavailable',
      delayed: false,
      rateLimited: false,
    };
  });
}

export async function getPlayerById(id: string): Promise<{
  player: PlayerProfile;
  team: TeamSummary | null;
  recentMatches: Match[];
} | null> {
  const res = await getPlayerDetailResult(id);
  if (!res.player) return null;
  return { player: res.player, team: res.team, recentMatches: res.recentMatches };
}

function collectVerifiedCachedTeams(): TeamSummary[] {
  const teamPool = new Map<string, TeamSummary>();
  const scan = (cache: Map<string, CacheEntry<unknown>>) => {
    for (const [, entry] of cache.entries()) {
      if (entry.source !== 'api-football') continue;
      if (entry.endpoint === '/standings' && Array.isArray(entry.data)) {
        for (const row of entry.data as StandingsRow[]) {
          teamPool.set(row.team.id, row.team);
        }
      }
      if (entry.endpoint === '/fixtures' && Array.isArray(entry.data)) {
        for (const m of entry.data as Match[]) {
          if (!teamPool.has(m.homeTeam.id)) teamPool.set(m.homeTeam.id, m.homeTeam);
          if (!teamPool.has(m.awayTeam.id)) teamPool.set(m.awayTeam.id, m.awayTeam);
        }
      }
      if (entry.endpoint === '/teams' && entry.data && typeof entry.data === 'object') {
        const teamData = (entry.data as { team?: TeamSummary }).team;
        if (teamData?.id) teamPool.set(teamData.id, teamData);
      }
      if (entry.endpoint === '/teams-search' && Array.isArray(entry.data)) {
        for (const teamData of entry.data as TeamSummary[]) {
          if (teamData?.id && !teamPool.has(teamData.id)) {
            teamPool.set(teamData.id, teamData);
          }
        }
      }
    }
  };
  scan(freshCache);
  scan(staleCache);
  return Array.from(teamPool.values());
}

function collectVerifiedCachedPlayers(): PlayerProfile[] {
  const playerPool = new Map<string, PlayerProfile>();
  const scan = (cache: Map<string, CacheEntry<unknown>>) => {
    for (const [, entry] of cache.entries()) {
      if (entry.source !== 'api-football') continue;
      if (entry.endpoint === '/players/squads' && Array.isArray(entry.data)) {
        for (const p of entry.data as PlayerProfile[]) {
          if (!playerPool.has(p.id)) playerPool.set(p.id, p);
        }
      }
      if (entry.endpoint === '/players/profiles' && Array.isArray(entry.data)) {
        for (const p of entry.data as PlayerProfile[]) {
          if (!playerPool.has(p.id)) playerPool.set(p.id, p);
        }
      }
      if (entry.endpoint === '/players/topscorers' && Array.isArray(entry.data)) {
        for (const s of entry.data as TopScorer[]) {
          if (!playerPool.has(s.playerId)) {
            playerPool.set(s.playerId, {
              id: s.playerId,
              name: { ar: s.playerName, fr: s.playerName, en: s.playerName },
              number: 0,
              position: 'FWD',
              age: 0,
              nationality: s.nationality,
              heightCm: 0,
              preferredFoot: { ar: '', fr: '', en: '' },
              teamId: s.team.id,
              stats: {
                appearances: s.appearances,
                goals: s.goals,
                assists: s.assists,
                yellowCards: 0,
                minutesPlayed: 0,
              },
              bio: { ar: s.playerName, fr: s.playerName, en: s.playerName },
            });
          }
        }
      }
    }
  };
  scan(freshCache);
  scan(staleCache);
  return Array.from(playerPool.values());
}

export async function searchAll(query: string): Promise<SearchResults> {
  const q = query.trim().toLowerCase();
  if (!q) {
    return { leagues: [], teams: [], players: [], articles: [] };
  }

  const leagues = getAllLeagues()
    .filter(
      (l) =>
        l.name.ar.toLowerCase().includes(q) ||
        l.name.fr.toLowerCase().includes(q) ||
        l.name.en.toLowerCase().includes(q) ||
        l.country.ar.toLowerCase().includes(q) ||
        l.country.en.toLowerCase().includes(q)
    )
    .slice(0, 5);

  const filterTeams = (pool: TeamSummary[]) =>
    pool
      .filter(
        (t) =>
          t.name.ar.toLowerCase().includes(q) ||
          t.name.fr.toLowerCase().includes(q) ||
          t.name.en.toLowerCase().includes(q) ||
          t.shortName.toLowerCase().includes(q)
      )
      .slice(0, 8);

  const filterPlayers = (pool: PlayerProfile[]) =>
    pool
      .filter(
        (p) =>
          p.name.ar.toLowerCase().includes(q) ||
          p.name.fr.toLowerCase().includes(q) ||
          p.name.en.toLowerCase().includes(q)
      )
      .slice(0, 6);

  let teams = filterTeams(collectVerifiedCachedTeams());
  let players = filterPlayers(collectVerifiedCachedPlayers());

  const needsTeamSearch = teams.length === 0 && q.length >= 3;
  const needsPlayerSearch = players.length === 0 && q.length >= 4 && /^[a-z0-9\s.-]+$/i.test(q);
  const apiKeyStatus =
    (needsTeamSearch || needsPlayerSearch) && !isQuotaExhaustedOrLow() && !isRateLimitCooldownActive()
      ? await getServerSecretStatus('API_FOOTBALL_KEY')
      : { configured: false, source: 'none' as const };

  // Query live verified API-Football search endpoints only when cached results are empty,
  // query is meaningful (>= 3 chars), and quota/rate limits allow.
  if (
    needsTeamSearch &&
    apiKeyStatus.configured &&
    !isQuotaExhaustedOrLow() &&
    !isRateLimitCooldownActive()
  ) {
    const mappedArabic = resolveEnglishSearchFromArabic(q);
    const searchTerm = (mappedArabic || q).replace(/[^a-z0-9\s-]/gi, ' ').trim();
    if (searchTerm.length >= 3) {
      const searchKey = buildCacheKey('/teams-search', { slug: searchTerm.toLowerCase() });
      const { fresh: cachedSearch, stale: staleSearch } = await getCachedWithEdge<TeamSummary[]>(
        searchKey,
        { endpoint: '/teams-search', leagueId: null, season: null }
      );
      if (cachedSearch) {
        teams = cachedSearch.data.slice(0, 8);
      } else {
        const apiTeams = await callApiFootball<
          Array<{
            team?: { id?: number; name?: string; logo?: string; founded?: number; country?: string };
            venue?: { name?: string };
          }>
        >(`/teams?search=${encodeURIComponent(searchTerm)}`);
        if (apiTeams.ok && Array.isArray(apiTeams.response)) {
          const verifiedTeams: TeamSummary[] = apiTeams.response
            .filter(
              (entry): entry is { team: { id: number; name: string; logo?: string; founded?: number; country?: string }; venue?: { name?: string } } =>
                typeof entry?.team?.id === 'number' &&
                typeof entry?.team?.name === 'string' &&
                entry.team.name.length > 0
            )
            .slice(0, 8)
            .map((entry) => {
              const country = entry.team.country || '';
              return {
                id: `af-team-${entry.team.id}`,
                name: {
                  ar: translateTeamName(entry.team.name, 'ar'),
                  fr: entry.team.name,
                  en: entry.team.name,
                },
                shortName: entry.team.name.slice(0, 3).toUpperCase(),
                logo: entry.team.logo,
                primaryColor: '#931800',
                secondaryColor: '#ffffff',
                country: { ar: country, fr: country, en: country },
                founded: entry.team.founded,
                stadium: entry.venue?.name
                  ? { ar: entry.venue.name, fr: entry.venue.name, en: entry.venue.name }
                  : undefined,
                leagueSlug: 'premier-league',
              };
            });
          await setCachedWithEdge(
            searchKey,
            verifiedTeams,
            FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS,
            'api-football',
            { endpoint: '/teams-search', leagueId: null, season: null }
          );
          teams = verifiedTeams;
        } else if (staleSearch) {
          teams = staleSearch.data.slice(0, 8);
        }
      }
    }
  }

  if (
    needsPlayerSearch &&
    apiKeyStatus.configured &&
    !isQuotaExhaustedOrLow() &&
    !isRateLimitCooldownActive()
  ) {
    const cleanPlayerTerm = q.replace(/[^a-z0-9\s-]/gi, ' ').trim();
    if (cleanPlayerTerm.length >= 4) {
      const pSearchKey = buildCacheKey('/players-search', {
        slug: cleanPlayerTerm.toLowerCase(),
      });
      const { fresh: cachedPSearch, stale: stalePSearch } = await getCachedWithEdge<PlayerProfile[]>(
        pSearchKey,
        { endpoint: '/players/profiles', leagueId: null, season: null }
      );
      if (cachedPSearch) {
        players = cachedPSearch.data.slice(0, 6);
      } else {
        const apiPlayers = await callApiFootball<
          Array<{
            player?: {
              id?: number;
              name?: string;
              age?: number | null;
              nationality?: string | null;
              height?: string | null;
              number?: number | null;
              position?: string | null;
            };
          }>
        >(`/players/profiles?search=${encodeURIComponent(cleanPlayerTerm)}`);
        if (apiPlayers.ok && Array.isArray(apiPlayers.response)) {
          const verifiedPlayers: PlayerProfile[] = apiPlayers.response
            .filter(
              (entry): entry is { player: { id: number; name: string; age?: number | null; nationality?: string | null; height?: string | null; number?: number | null; position?: string | null } } =>
                typeof entry?.player?.id === 'number' &&
                typeof entry?.player?.name === 'string' &&
                entry.player.name.length > 0
            )
            .slice(0, 6)
            .map((entry) => {
              const nat = entry.player.nationality || '';
              const heightMatch = (entry.player.height || '').match(/\d+/);
              return {
                id: `af-player-${entry.player.id}`,
                name: { ar: entry.player.name, fr: entry.player.name, en: entry.player.name },
                number: typeof entry.player.number === 'number' ? entry.player.number : 0,
                position: mapPositionCode(entry.player.position),
                age: typeof entry.player.age === 'number' ? entry.player.age : 0,
                nationality: { ar: nat, fr: nat, en: nat },
                heightCm: heightMatch ? Number.parseInt(heightMatch[0], 10) : 0,
                preferredFoot: { ar: '', fr: '', en: '' },
                teamId: '',
                stats: {
                  appearances: 0,
                  goals: 0,
                  assists: 0,
                  yellowCards: 0,
                  minutesPlayed: 0,
                },
                bio: {
                  ar: nat ? `${entry.player.name} — ${nat}` : entry.player.name,
                  fr: nat ? `${entry.player.name} — ${nat}` : entry.player.name,
                  en: nat ? `${entry.player.name} — ${nat}` : entry.player.name,
                },
              };
            });
          await setCachedWithEdge(
            pSearchKey,
            verifiedPlayers,
            FOOTBALL_CONFIG.CACHE_TTL.STANDINGS_MS,
            'api-football',
            { endpoint: '/players/profiles', leagueId: null, season: null }
          );
          players = verifiedPlayers;
        } else if (stalePSearch) {
          players = stalePSearch.data.slice(0, 6);
        }
      }
    }
  }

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
  return [...LEAGUES]
    .map((l) => {
      const sc = seasonCache.get(l.id)?.data;
      return sc
        ? {
            ...l,
            season: sc.activeSeason,
            availableSeasons: sc.availableSeasons,
          }
        : l;
    })
    .sort((a, b) => a.priority - b.priority);
}

export function getAllTeams(): TeamSummary[] {
  return collectVerifiedCachedTeams();
}

export function getAllPlayers(): PlayerProfile[] {
  return collectVerifiedCachedPlayers();
}

/**
 * Returns non-secret server diagnostics for /api/debug.
 */
export async function getDebugSnapshot() {
  const now = new Date();
  const moroccoDate = getMoroccoDateString(now);
  const [apiKeyStatus, debugSecretStatus] = await Promise.all([
    getServerSecretStatus('API_FOOTBALL_KEY'),
    getServerSecretStatus('DEBUG_SECRET'),
  ]);

  const leagueCoverage: LeagueCoverageState[] = getAllLeagues().map((l) => {
    const sc = seasonCache.get(l.id)?.data;
    const season = sc?.activeSeason ?? null;
    const standingsKey =
      season !== null ? buildCacheKey('/standings', { leagueId: l.id, season }) : null;
    const hasStandings = Boolean(
      standingsKey &&
        (getCached(standingsKey, { endpoint: '/standings', leagueId: l.id, season }) ||
          getStaleCached(standingsKey, { endpoint: '/standings', leagueId: l.id, season }))
    );

    return {
      id: l.id,
      slug: l.slug,
      name: l.name.en,
      verifiedApiName: sc?.leagueName ?? null,
      verifiedCountry: sc?.countryName ?? null,
      availableSeasons: sc?.availableSeasons ?? [],
      currentSeason: season,
      seasonSource: sc?.source ?? 'unavailable',
      seasonUpdatedAt: sc?.updatedAt ?? null,
      fixturesCountToday: todayLeagueCounts.get(l.id) ?? 0,
      standingsCached: hasStandings,
    };
  });

  return {
    timezone: FOOTBALL_CONFIG.TIMEZONE,
    moroccoDate,
    moroccoTime: toMoroccoTime(now, 'en', { includeSeconds: true }),
    moroccoIso: toMoroccoIsoWithOffset(now),
    apiKeyConfigured: apiKeyStatus.configured,
    apiKeySource: apiKeyStatus.source,
    debugSecretConfigured: debugSecretStatus.configured,
    debugSecretSource: debugSecretStatus.source,
    remainingQuota: {
      remaining: quotaState.remaining,
      limit: quotaState.limit,
      updatedAt: quotaState.updatedAt,
      livePollingPaused: isQuotaExhaustedOrLow(),
    },
    leagueCoverage,
    recentRequests: lastApiDiagnostics,
    lastApiErrors,
    cacheConfig: FOOTBALL_CONFIG.CACHE_TTL,
  };
}
