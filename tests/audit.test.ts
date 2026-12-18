import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { clearFootballCachesForTest, getMatchesByDate, getLiveMatches, getMatchById, getLeagueStandings, getCurrentSeason, searchAll } from '../lib/data/football-service';

const originalFetch = globalThis.fetch;
function response(data: unknown) { return new Response(JSON.stringify({ status: 'ok', count: Array.isArray(data) ? data.length : 1, data }), { status: 200, headers: { 'content-type': 'application/json' } }); }
beforeEach(() => { clearFootballCachesForTest(); });
afterEach(() => { globalThis.fetch = originalFetch; clearFootballCachesForTest(); });

describe('SStats football data provider', () => {
  it('loads date fixtures from the documented /Ls/List endpoint using Date', async () => {
    let requested = '';
    globalThis.fetch = (async (input: RequestInfo | URL) => { requested = String(input); return response([{ id: 'AB12CD34', date: '2026-12-17T18:00:00Z', statusName: 'NotStarted', homeTeam: { uniqueId: 'HOME1234', name: 'Home FC' }, awayTeam: { uniqueId: 'AWAY1234', name: 'Away FC' }, homeResult: null, awayResult: null }]); }) as typeof fetch;
    const result = await getMatchesByDate('2026-12-17');
    expect(requested).toContain('/Ls/List');
    expect(new URL(requested).searchParams.get('Date')).toBe('2026-12-17');
    expect(result.matches[0]?.id).toBe('AB12CD34');
    expect(result.source).toBe('sstats');
  });
  it('loads live matches using the documented Live filter', async () => {
    let requested = '';
    globalThis.fetch = (async (input: RequestInfo | URL) => { requested = String(input); return response([]); }) as typeof fetch;
    await getLiveMatches();
    expect(new URL(requested).searchParams.get('Live')).toBe('true');
  });
  it('loads match details and lineups through SStats match endpoints', async () => {
    const paths: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => { const url = new URL(String(input)); paths.push(url.pathname); if (url.pathname.endsWith('/GameInfo')) return response({ game: { id: 'AB12CD34', date: '2026-12-17T18:00:00Z', statusName: 'Finished', homeTeam: { uniqueId: 'HOME1234', name: 'Home FC' }, awayTeam: { uniqueId: 'AWAY1234', name: 'Away FC' }, homeResult: 2, awayResult: 1 } }); return response({ lineups: [], players: [] }); }) as typeof fetch;
    const match = await getMatchById('AB12CD34');
    expect(match?.homeScore).toBe(2);
    expect(paths).toContain('/Ls/GameInfo');
    expect(paths).toContain('/Ls/GameLineups');
  });
  it('does not invent top scorer data when SStats has no documented league top-scorers route', async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) => { const path = new URL(String(input)).pathname; if (path.endsWith('/Leagues')) return response([{ id: 'league-x', name: 'Premier League' }]); if (path.endsWith('/Seasons')) return response([{ uniqueId: 'season-x', years: '2026-2027', isCurrentSeason: true }]); if (path.endsWith('/Standings')) return response([]); return response([]); }) as typeof fetch;
    const result = await getLeagueStandings('premier-league');
    expect(result.topScorers).toEqual([]);
    expect(result.sectionStatus.topScorers.unavailable).toBe(true);
  });
  it('returns a safe empty search response for a short query', async () => {
    expect(await searchAll('a')).toEqual({ leagues: [], teams: [], players: [], articles: [] });
  });
  it('resolves season metadata using SStats league and season catalogs', async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) => { const url = new URL(String(input)); if (url.pathname.endsWith('/Leagues')) return response([{ id: 'league-x', name: 'Premier League', country: { name: 'England' } }]); return response([{ uniqueId: 'season-x', years: '2026-2027', isCurrentSeason: true }]); }) as typeof fetch;
    const result = await getCurrentSeason(1002);
    expect(result.season).toBe(2026);
    expect(result.source).toBe('sstats');
  });
});
