import { LEAGUES } from './leagues';
import { FOOTBALL_CONFIG } from '@/lib/config/football';
import { getServerSecretStatus, getServerSecretValue } from '@/lib/server/env';
import { getMoroccoDateString, getMoroccoTime24, toMoroccoIsoWithOffset } from '@/lib/time';
import { getAllArticles } from './articles';
import { translateTeamName } from './team-translations';
import type {
  CompetitionSlug, DataSource, LeagueInfo, LineupPlayer, Match, MatchEvent,
  MatchStat, MatchStatus, PlayerProfile, SearchResults, SectionStatus,
  StandingsRow, TeamSummary, TopScorer,
} from '@/lib/types';

const BASE_URL = FOOTBALL_CONFIG.SSTATS_BASE_URL;
const CACHE_TTL = 30_000;
function moroccoOffsetHours(instant = new Date().toISOString()): number {
  const localIso = toMoroccoIsoWithOffset(instant);
  const offset = localIso.slice(-6);
  const match = offset.match(/^([+-])(\d{2}):(\d{2})$/);
  if (!match) return 0;
  const hours = Number(match[2]) + Number(match[3]) / 60;
  return match[1] === '-' ? -hours : hours;
}
const cache = new Map<string, { expires: number; value: unknown }>();
let lastError: string | null = null;
let lastRequestAt: string | null = null;

interface SStatsEnvelope<T> { status?: string; data?: T | null; message?: string | null; count?: number | null; }
type Raw = Record<string, any>;
const now = () => new Date().toISOString();
const text = (v: unknown, fallback = ''): string => typeof v === 'string' ? v : v == null ? fallback : String(v);
const num = (v: unknown, fallback = 0): number => { const n = typeof v === 'number' ? v : Number(v); return Number.isFinite(n) ? n : fallback; };
const nullableNum = (v: unknown): number | null => v == null || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null;
const localized = (v: unknown) => { const s = text(v); return { ar: s, fr: s, en: s }; };
const cacheGet = <T>(key: string): T | null => { const x = cache.get(key); if (!x || x.expires < Date.now()) { cache.delete(key); return null; } return x.value as T; };
const cacheSet = <T>(key: string, value: T, ttl = CACHE_TTL) => cache.set(key, { expires: Date.now() + ttl, value });

async function sstats<T>(path: string, params: Record<string, string | number | boolean | undefined> = {}, ttl = CACHE_TTL): Promise<T> {
  const url = new URL(path, BASE_URL);
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  const apiKey = await getServerSecretValue('SSTATS_API_KEY');
  if (apiKey) url.searchParams.set('apikey', apiKey);
  const key = url.toString().replace(/([?&]apikey=)[^&]+/, '$1[redacted]');
  const cached = cacheGet<T>(key);
  if (cached !== null) return cached;
  lastRequestAt = now();
  let response: Response;
  try {
    response = await fetch(url.toString(), {
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'br, gzip',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === 'TimeoutError' || error.name === 'AbortError');
    lastError = timedOut
      ? `SStats request timed out for ${path} after 20 seconds`
      : `SStats network request failed for ${path}`;
    throw new Error(lastError);
  }
  if (!response.ok) {
    lastError = `SStats returned HTTP ${response.status} for ${path}`;
    throw new Error(lastError);
  }
  const body = await response.json() as SStatsEnvelope<T> | T;
  const payload = typeof body === 'object' && body !== null && 'data' in body ? (body as SStatsEnvelope<T>).data : body as T;
  if (payload == null) throw new Error((body as SStatsEnvelope<T>).message || `SStats returned no data for ${path}`);
  cacheSet(key, payload, ttl);
  lastError = null;
  return payload;
}

function teamFromRaw(raw: Raw | null | undefined, league?: LeagueInfo): TeamSummary {
  const name = text(raw?.name || raw?.shortName, 'Unknown team');
  const country = text(raw?.country?.name || raw?.countryName, league?.country.en || '');
  const resolvedLeague = league || LEAGUES.find(item => item.country.en.toLowerCase() === country.toLowerCase()) || LEAGUES[0];
  const id = text(raw?.uniqueId || raw?.id, 'unknown');
  return {
    id, name: { ar: translateTeamName(name, 'ar'), fr: name, en: name },
    shortName: text(raw?.shortName || raw?.abbreviation, name.slice(0, 3).toUpperCase()),
    logo: raw?.logoUrl && String(raw.logoUrl).startsWith('http') ? raw.logoUrl : undefined,
    primaryColor: resolvedLeague.accentColor, secondaryColor: '#ffffff',
    country: { ar: country, fr: country, en: country }, leagueSlug: resolvedLeague.slug,
  };
}

function statusFromRaw(raw: Raw): MatchStatus {
  const s = `${text(raw.statusName)} ${text(raw.status)}`.toLowerCase();
  if (/live|1st half|2nd half|half time|extra time|penalt|in progress|playing|period/.test(s)) return 'LIVE';
  if (/finished|ended|after penalties|after extra|full.?time|ft/.test(s)) return 'FINISHED';
  if (/postpon|cancel|abandon|suspend|interrupted/.test(s)) return 'POSTPONED';
  return 'UPCOMING';
}
function findLeagueByName(name: string): LeagueInfo {
  const n = name.toLowerCase();
  return LEAGUES.find(l => [l.name.en, l.name.fr, l.name.ar].some(x => x.toLowerCase() === n || n.includes(x.toLowerCase()) || x.toLowerCase().includes(n))) || LEAGUES[0];
}
function mapMatch(raw: Raw): Match {
  const dateValue = text(raw.dateUtc || raw.date, new Date().toISOString());
  const date = new Date(dateValue);
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const league = findLeagueByName(text(raw.tournament?.name || raw.league?.name || raw.leagueName));
  const home = teamFromRaw(raw.homeTeam, league);
  const away = teamFromRaw(raw.awayTeam, league);
  const status = statusFromRaw(raw);
  const homeScore = nullableNum(raw.homeResult);
  const awayScore = nullableNum(raw.awayResult);
  return {
    id: text(raw.id), leagueSlug: league.slug, leagueId: league.id,
    date: getMoroccoDateString(safeDate.toISOString()), kickoffIso: safeDate.toISOString(),
    kickoffTime: getMoroccoTime24(safeDate.toISOString()),
    status, statusCode: text(raw.statusName || raw.status), season: nullableNum(raw.season?.year || raw.season?.years) ?? undefined,
    minute: status === 'LIVE' ? nullableNum(raw.minute || raw.liveMinute) : null,
    venue: undefined, referee: undefined, round: raw.roundName ? localized(raw.roundName) : undefined,
    homeTeam: home, awayTeam: away, homeScore, awayScore,
    halftimeScore: nullableNum(raw.homeResultHT) !== null && nullableNum(raw.awayResultHT) !== null ? { home: num(raw.homeResultHT), away: num(raw.awayResultHT) } : null,
  };
}

function statusPayload(ok: boolean, source: DataSource, error?: string): SectionStatus {
  return { ok, unavailable: !ok, source, error, updatedAt: now() };
}

export interface TeamDetailResult { status: 'ok' | 'not_found' | 'rate_limited' | 'unavailable'; team: TeamSummary | null; squad: PlayerProfile[]; matches: Match[]; source: DataSource; delayed: boolean; rateLimited: boolean; error?: string; }
export interface PlayerDetailResult { status: 'ok' | 'not_found' | 'rate_limited' | 'unavailable'; player: PlayerProfile | null; team: TeamSummary | null; recentMatches: Match[]; source: DataSource; delayed: boolean; rateLimited: boolean; error?: string; }

export function buildCacheKey(endpoint: string, params: Record<string, string | number | null | undefined> = {}) { return `${endpoint}|${Object.entries(params).filter(([,v]) => v != null).map(([k,v]) => `${k}=${v}`).join('|')}`; }
export function clearFootballCachesForTest() { cache.clear(); }
export function getAllLeagues(): LeagueInfo[] { return LEAGUES; }
export function getAllTeams(): TeamSummary[] { return []; }
export function getAllPlayers(): PlayerProfile[] { return []; }

export async function getCurrentSeason(leagueId: number): Promise<{ season: number | null; availableSeasons: number[]; leagueName?: string; countryName?: string; source: DataSource; error?: string; updatedAt: string }> {
  const league = LEAGUES.find(l => l.id === leagueId) || LEAGUES[0];
  try {
    const leagues = await sstats<Raw[]>('/Ls/Leagues', {}, 6 * 60 * 60 * 1000);
    const matched = leagues.find(x => text(x.name).toLowerCase() === league.name.en.toLowerCase() || text(x.name).toLowerCase().includes(league.name.en.toLowerCase())) || leagues.find(x => league.name.en.toLowerCase().includes(text(x.name).toLowerCase()));
    if (!matched) return { season: null, availableSeasons: [], source: 'unavailable', error: `SStats league not found: ${league.name.en}`, updatedAt: now() };
    const seasons = await sstats<Raw[]>('/Ls/Seasons', { leagueId: text(matched.id) }, 60 * 60 * 1000);
    const years = seasons.map(x => num(String(x.years).match(/\d{4}/)?.[0], NaN)).filter(Number.isFinite);
    const current = seasons.find(x => x.isCurrentSeason) || seasons.slice().sort((a, b) => num(String(b.years).match(/\d{4}/)?.[0]) - num(String(a.years).match(/\d{4}/)?.[0]))[0];
    return { season: current ? num(String(current.years).match(/\d{4}/)?.[0], null as any) : null, availableSeasons: [...new Set(years)].sort((a,b)=>a-b), leagueName: text(matched.name), countryName: text(matched.country?.name), source: 'sstats', updatedAt: now() };
  } catch (e) { return { season: null, availableSeasons: [], source: 'unavailable', error: e instanceof Error ? e.message : 'SStats unavailable', updatedAt: now() }; }
}

async function loadMatches(params: Record<string, string | number | boolean>, key: string, ttl = CACHE_TTL): Promise<Match[]> {
  const cached = cacheGet<Match[]>(key); if (cached) return cached;
  const data = await sstats<Raw[]>('/Ls/List', { Limit: 1000, TimeZone: moroccoOffsetHours(typeof params.Date === 'string' ? `${params.Date}T12:00:00Z` : new Date().toISOString()), ...params }, 25_000);
  const matches = (Array.isArray(data) ? data : []).map(mapMatch).filter(m => m.id && m.homeTeam.id !== 'unknown' && m.awayTeam.id !== 'unknown');
  cacheSet(key, matches, ttl);
  return matches;
}
export async function getMatchesByDate(dateInput?: string) {
  const date = dateInput || getMoroccoDateString();
  try { const matches = await loadMatches({ Date: date }, `matches:${date}`, FOOTBALL_CONFIG.CACHE_TTL.FIXTURES_BY_DATE_MS); return { matches, source: 'sstats' as DataSource, delayed: false, unavailable: false, error: null, updatedAt: now() }; }
  catch (e) { return { matches: [] as Match[], source: 'unavailable' as DataSource, delayed: false, unavailable: true, error: e instanceof Error ? e.message : 'SStats unavailable', updatedAt: now() }; }
}
export async function getLiveMatches() {
  try { const matches = await loadMatches({ Live: true }, 'matches:live', FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS); return { matches, source: 'sstats' as DataSource, delayed: false, unavailable: false, pollingPaused: false, error: null, updatedAt: now() }; }
  catch (e) { return { matches: [] as Match[], source: 'unavailable' as DataSource, delayed: false, unavailable: true, pollingPaused: false, error: e instanceof Error ? e.message : 'SStats unavailable', updatedAt: now() }; }
}

function mapEvent(raw: Raw, homeId: string, awayId: string): MatchEvent | null {
  const actions = Array.isArray(raw.actions) ? raw.actions : [];
  const action = actions[0] || {};
  const description = `${text(raw.reason)} ${text(action.actionName || action.actionType)} ${text(raw.comment)} ${text(action.comment)}`.toLowerCase();
  let type: MatchEvent['type'] | null = null;
  if (/goal|scored|penalty scored/.test(description)) type = 'goal';
  else if (/yellow/.test(description)) type = 'yellow';
  else if (/red|sent off/.test(description)) type = 'red';
  else if (/substitution|substitute/.test(description)) type = 'sub';
  else if (/var/.test(description)) type = 'var';
  if (!type) return null;
  const side = num(raw.team) === 1 || raw.teamId === homeId ? 'home' : 'away';
  return { id: text(raw.uid || raw.sourceEventId || `${raw.time}-${description}`), minute: num(raw.minute ?? raw.time), extraMinute: nullableNum(raw.injuryTime) || undefined, teamSide: side, type, playerName: text(action.playerName || raw.comment, '—'), playerId: action.playerId ? text(action.playerId) : undefined, assistName: action.assist?.name ? text(action.assist.name) : undefined, detail: localized(text(raw.reason || raw.comment)) };
}
function mapLineupPlayer(raw: Raw): LineupPlayer {
  const pos = `${text(raw.position)} ${raw.isGoalkeeper ? 'GK' : ''}`.toLowerCase();
  const position: LineupPlayer['position'] = /goalkeeper|\bgk\b/.test(pos) ? 'GK' : /def|back/.test(pos) ? 'DEF' : /forward|striker|wing/.test(pos) ? 'FWD' : 'MID';
  return { id: text(raw.playerId || raw.id), name: text(raw.playerName || raw.name, '—'), number: num(raw.shirtNumber), position };
}
export async function getMatchById(id: string): Promise<Match | null> {
  if (!id || !/^[\w-]{4,100}$/.test(id)) return null;
  try {
    const [detail, lineup] = await Promise.all([
      sstats<Raw>('/Ls/GameInfo', { id }, 20_000),
      sstats<Raw>('/Ls/GameLineups', { id }, 60_000).catch(() => null),
    ]);
    const raw = detail.game || detail;
    const match = mapMatch(raw);
    match.venue = detail.venue ? localized(detail.venue) : undefined;
    match.referee = detail.referee || undefined;
    const events = Array.isArray(detail.events) ? detail.events : [];
    match.events = events.map((e: Raw) => mapEvent(e, match.homeTeam.id, match.awayTeam.id)).filter(Boolean) as MatchEvent[];
    if (lineup?.lineups?.length) {
      const home = lineup.lineups.find((x: Raw) => num(x.side) === 1) || lineup.lineups[0];
      const away = lineup.lineups.find((x: Raw) => num(x.side) === 2) || lineup.lineups[1];
      const starters = (x: Raw | undefined) => (x?.players || []).filter((p: Raw) => num(p.kind) === 0).map(mapLineupPlayer);
      const subs = (x: Raw | undefined) => (x?.players || []).filter((p: Raw) => num(p.kind) === 1).map(mapLineupPlayer);
      match.lineups = { homeFormation: text(home?.formation), awayFormation: text(away?.formation), homeStarters: starters(home), awayStarters: starters(away), homeSubstitutes: subs(home), awaySubstitutes: subs(away) };
    }
    const statsByPeriod = detail.statistics && typeof detail.statistics === 'object' ? Object.values(detail.statistics as Record<string, Raw>) : [];
    const metrics = statsByPeriod.flatMap((period: Raw) => Array.isArray(period?.metrics) ? period.metrics : []);
    match.stats = metrics.filter((s: Raw) => s?.name).map((s: Raw) => ({ key: text(s.id || s.name), label: localized(s.name), home: s.home?.raw ?? s.home?.value ?? '—', away: s.away?.raw ?? s.away?.value ?? '—', homePercent: nullableNum(s.home?.percentage) ?? undefined, awayPercent: nullableNum(s.away?.percentage) ?? undefined } as MatchStat));
    return match;
  } catch { return null; }
}

export async function getLeagueStandings(leagueSlug: CompetitionSlug) {
  const league = LEAGUES.find(l => l.slug === leagueSlug) || LEAGUES[0];
  const emptyStatus = statusPayload(false, 'unavailable');
  try {
    const all = await sstats<Raw[]>('/Ls/Leagues', {}, 6 * 60 * 60 * 1000);
    const remote = all.find(x => text(x.name).toLowerCase() === league.name.en.toLowerCase() || text(x.name).toLowerCase().includes(league.name.en.toLowerCase())) || all.find(x => league.name.en.toLowerCase().includes(text(x.name).toLowerCase()));
    if (!remote) throw new Error(`SStats league not found: ${league.name.en}`);
    const seasons = await sstats<Raw[]>('/Ls/Seasons', { leagueId: text(remote.id) }, 60 * 60 * 1000);
    const season = seasons.find(x => x.isCurrentSeason) || seasons.slice().sort((a, b) => num(String(b.years).match(/\d{4}/)?.[0]) - num(String(a.years).match(/\d{4}/)?.[0]))[0];
    if (!season?.uniqueId) throw new Error(`No SStats season available for ${league.name.en}`);
    const [tables, fixtures] = await Promise.all([
      sstats<Raw[]>('/Ls/Standings', { seasonId: season.uniqueId }, 10 * 60 * 1000),
      sstats<Raw[]>('/Ls/List', { SeasonId: season.uniqueId, Limit: 1000, TimeZone: moroccoOffsetHours() }, 5 * 60 * 1000).catch(() => [] as Raw[]),
    ]);
    const rows: StandingsRow[] = (tables || []).flatMap((t: Raw) => t.rows || []).filter((r: Raw) => r.team || r.teamName).map((r: Raw) => ({
      rank: num(r.position), team: teamFromRaw(r.team || { uniqueId: r.teamId, name: r.teamName }, league),
      played: num(r.played), won: num(r.won), drawn: num(r.drawn), lost: num(r.lost),
      goalsFor: num(r.goalsFor), goalsAgainst: num(r.goalsAgainst), goalDiff: num(r.goalDifference), points: num(r.points), form: [],
    }));
    const mappedFixtures = (fixtures || []).map(mapMatch);
    const standingsStatus = statusPayload(rows.length > 0, rows.length ? 'sstats' : 'unavailable', rows.length ? undefined : 'SStats did not return standings for this season.');
    const fixtureStatus = statusPayload(true, 'sstats');
    const scorersStatus = statusPayload(false, 'unavailable', 'SStats OpenAPI does not expose a league top-scorers endpoint.');
    return { league: { ...league, season: num(String(season.years).match(/\d{4}/)?.[0], null as any) }, season: num(String(season.years).match(/\d{4}/)?.[0], null as any), availableSeasons: seasons.map(s => num(String(s.years).match(/\d{4}/)?.[0], NaN)).filter(Number.isFinite), standings: rows, topScorers: [] as TopScorer[], fixtures: mappedFixtures, source: rows.length || mappedFixtures.length ? 'sstats' as DataSource : 'unavailable' as DataSource, delayed: false, unavailable: !rows.length && !mappedFixtures.length, error: standingsStatus.error || undefined, sectionStatus: { standings: standingsStatus, topScorers: scorersStatus, fixtures: fixtureStatus }, remainingQuota: null, updatedAt: now() };
  } catch (e) {
    const error = e instanceof Error ? e.message : 'SStats standings unavailable';
    return { league, season: null, availableSeasons: [], standings: [] as StandingsRow[], topScorers: [] as TopScorer[], fixtures: [] as Match[], source: 'unavailable' as DataSource, delayed: false, unavailable: true, error, sectionStatus: { standings: { ...emptyStatus, error }, topScorers: { ...emptyStatus, error: 'Top scorers endpoint is not documented in SStats OpenAPI.' }, fixtures: { ...emptyStatus, error } }, remainingQuota: null, updatedAt: now() };
  }
}

function mapPlayer(raw: Raw, teamId = '', career: Raw[] = []): PlayerProfile {
  const name = text(raw.name, 'Unknown player');
  const birth = raw.birthdate ? new Date(raw.birthdate) : null;
  const age = birth && !Number.isNaN(birth.getTime()) ? Math.max(0, Math.floor((Date.now() - birth.getTime()) / 31_557_600_000)) : 0;
  const role = text(raw.role || raw.position).toLowerCase();
  const position: PlayerProfile['position'] = /goalkeeper/.test(role) ? 'GK' : /defender/.test(role) ? 'DEF' : /forward|striker/.test(role) ? 'FWD' : 'MID';
  return { id: text(raw.id || raw.uniqueId), name: localized(name), number: num(raw.number), position, age, nationality: localized(raw.country?.name || ''), heightCm: 0, preferredFoot: localized(''), teamId: text(raw.currentTeamId || teamId), stats: { appearances: career.length ? career.reduce((sum, row) => sum + num(row.matchesPlayed), 0) : null, goals: career.length ? career.reduce((sum, row) => sum + num(row.goals), 0) : null, assists: career.length ? career.reduce((sum, row) => sum + num(row.assists), 0) : null, yellowCards: career.length ? career.reduce((sum, row) => sum + num(row.yellowCards), 0) : null, minutesPlayed: null }, bio: localized('') };
}
export async function getTeamDetailResult(id: string): Promise<TeamDetailResult> {
  try {
    const [teams, players, games] = await Promise.all([
      sstats<Raw[]>('/Ls/Teams', { id }, 60 * 60 * 1000),
      sstats<Raw[]>('/Ls/Players', { teamId: id, limit: 100 }, 30 * 60 * 1000).catch(() => [] as Raw[]),
      sstats<Raw[]>('/Ls/List', { Team: id, Limit: 50, TimeZone: moroccoOffsetHours() }, 2 * 60 * 1000).catch(() => [] as Raw[]),
    ]);
    const raw = teams.find(t => text(t.uniqueId) === id || text(t.id) === id) || teams[0];
    if (!raw) return { status: 'not_found', team: null, squad: [], matches: [], source: 'unavailable', delayed: false, rateLimited: false };
    return { status: 'ok', team: teamFromRaw(raw), squad: players.map(p => mapPlayer(p, id)), matches: games.map(mapMatch), source: 'sstats', delayed: false, rateLimited: false };
  } catch (e) { return { status: 'unavailable', team: null, squad: [], matches: [], source: 'unavailable', delayed: false, rateLimited: false, error: e instanceof Error ? e.message : 'SStats unavailable' }; }
}
export async function getTeamById(id: string) { return (await getTeamDetailResult(id)).team; }
export async function getPlayerDetailResult(id: string): Promise<PlayerDetailResult> {
  try {
    const detail = await sstats<Raw>('/Ls/PlayerInfo', { id }, 60 * 60 * 1000);
    const raw = detail.player || detail;
    if (!raw?.id) return { status: 'not_found', player: null, team: null, recentMatches: [], source: 'unavailable', delayed: false, rateLimited: false };
    let team: TeamSummary | null = null;
    if (raw.currentTeamId) { const teams = await sstats<Raw[]>('/Ls/Teams', { id: raw.currentTeamId }, 60 * 60 * 1000).catch(() => []); if (teams[0]) team = teamFromRaw(teams[0]); }
    return { status: 'ok', player: mapPlayer(raw, '', Array.isArray(detail.career) ? detail.career : []), team, recentMatches: [], source: 'sstats', delayed: false, rateLimited: false };
  } catch (e) { return { status: 'unavailable', player: null, team: null, recentMatches: [], source: 'unavailable', delayed: false, rateLimited: false, error: e instanceof Error ? e.message : 'SStats unavailable' }; }
}
export async function getPlayerById(id: string) { return (await getPlayerDetailResult(id)).player; }
export async function searchAll(query: string): Promise<SearchResults> {
  const q = query.trim().slice(0, 80);
  const articles = getAllArticles().filter(a => `${a.title.en} ${a.title.ar} ${a.title.fr}`.toLowerCase().includes(q.toLowerCase()));
  if (q.length < 2) return { leagues: [], teams: [], players: [], articles };
  try {
    const [teams, players, leagues] = await Promise.all([
      sstats<Raw[]>('/Ls/Teams', { name: q }, 60_000).catch(() => [] as Raw[]),
      sstats<Raw[]>('/Ls/Players', { name: q, limit: 20 }, 60_000).catch(() => [] as Raw[]),
      sstats<Raw[]>('/Ls/Leagues', { name: q }, 60_000).catch(() => [] as Raw[]),
    ]);
    return { leagues: leagues.map(x => findLeagueByName(text(x.name))).filter((x,i,a) => a.findIndex(y=>y.slug===x.slug)===i), teams: teams.map(t=>teamFromRaw(t)), players: players.map(p=>mapPlayer(p)), articles };
  } catch { return { leagues: [], teams: [], players: [], articles }; }
}
export async function getDebugSnapshot() {
  const [keyStatus, debugStatus] = await Promise.all([getServerSecretStatus('SSTATS_API_KEY'), getServerSecretStatus('DEBUG_SECRET')]);
  return { provider: 'SStats', baseUrl: BASE_URL, sstatsKeyConfigured: keyStatus.configured, sstatsKeySource: keyStatus.source, debugSecretConfigured: debugStatus.configured, debugSecretSource: debugStatus.source, lastRequestAt, lastError, cacheEntries: cache.size, checkedAt: now() };
}
