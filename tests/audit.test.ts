import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { NextRequest } from 'next/server';
import {
  buildCacheKey,
  clearFootballCachesForTest,
  getCurrentSeason,
  getDebugSnapshot,
  getLeagueStandings,
  getLiveMatches,
  getMatchesByDate,
  getPlayerById,
  getPlayerDetailResult,
  getTeamById,
  getTeamDetailResult,
  mapApiFootballFixtures,
  mapApiFootballStatus,
  searchAll,
} from '../lib/data/football-service';
import { getSharedFootballStore } from '../lib/data/cache-store';
import { LEAGUES } from '../lib/data/leagues';
import { resolveEnglishSearchFromArabic, translateTeamName } from '../lib/data/team-translations';
import { getDictionary } from '../lib/i18n/dictionaries';
import { getMoroccoDateString, isMatchInLiveWindow, shiftMoroccoDate } from '../lib/time';
import { GET as getTeamRoute } from '../app/api/teams/[id]/route';
import { GET as getPlayerRoute } from '../app/api/players/[id]/route';

const ORIG_FETCH = globalThis.fetch;
const ORIG_API_KEY = process.env.API_FOOTBALL_KEY;

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      'x-ratelimit-requests-remaining': '90',
      'x-ratelimit-requests-limit': '100',
      ...headers,
    },
  });
}

beforeEach(() => {
  clearFootballCachesForTest();
  process.env.API_FOOTBALL_KEY = 'test-secret-api-key-value';
});

afterEach(() => {
  globalThis.fetch = ORIG_FETCH;
  if (ORIG_API_KEY === undefined) {
    delete process.env.API_FOOTBALL_KEY;
  } else {
    process.env.API_FOOTBALL_KEY = ORIG_API_KEY;
  }
  clearFootballCachesForTest();
});

describe('AlKoorra Data Accuracy Audit', () => {
  it('uses verified official API-Football league IDs and sets unresolved seasons to null', () => {
    const bySlug = new Map(LEAGUES.map((l) => [l.slug, l.id]));
    expect(bySlug.get('botola-pro')).toBe(200);
    expect(bySlug.get('premier-league')).toBe(39);
    expect(bySlug.get('la-liga')).toBe(140);
    expect(bySlug.get('champions-league')).toBe(2);
    for (const league of LEAGUES) {
      expect(league.season).toBeNull();
    }
  });

  it('retrieves available seasons per league independently and never silently downgrades to 2024', async () => {
    const requestedUrls: string[] = [];

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      requestedUrls.push(url);

      if (url.includes('/leagues?id=39')) {
        return jsonResponse({
          results: 1,
          errors: [],
          response: [
            {
              league: { id: 39, name: 'Premier League', type: 'League' },
              country: { name: 'England' },
              seasons: [
                { year: 2022, start: '2022-08-05', end: '2023-05-28', current: false },
                { year: 2023, start: '2023-08-11', end: '2024-05-19', current: false },
                { year: 2024, start: '2024-08-16', end: '2025-05-25', current: false },
                { year: 2025, start: '2025-08-15', end: '2026-05-24', current: false },
                { year: 2026, start: '2026-08-14', end: '2027-05-23', current: true },
              ],
            },
          ],
        });
      }

      if (url.includes('/leagues?id=200')) {
        return jsonResponse({
          results: 1,
          errors: [],
          response: [
            {
              league: { id: 200, name: 'Botola Pro', type: 'League' },
              country: { name: 'Morocco' },
              seasons: [
                { year: 2024, start: '2024-08-30', end: '2025-05-20', current: false },
                { year: 2025, start: '2025-09-01', end: '2026-06-30', current: true },
              ],
            },
          ],
        });
      }

      if (url.includes('season=2026')) {
        return jsonResponse({
          results: 0,
          errors: { plan: 'Free plans do not have access to this season, try from 2022 to 2024.' },
          response: [],
        });
      }

      return jsonResponse({ results: 0, errors: [], response: [] });
    }) as typeof fetch;

    const eplSeason = await getCurrentSeason(39);
    const botolaSeason = await getCurrentSeason(200);

    expect(eplSeason.season).toBe(2026);
    expect(eplSeason.availableSeasons).toEqual([2022, 2023, 2024, 2025, 2026]);
    expect(botolaSeason.season).toBe(2025);
    expect(botolaSeason.availableSeasons).toEqual([2024, 2025]);

    const epl = await getLeagueStandings('premier-league');
    expect(epl.season).toBe(2026);
    expect(epl.standings).toEqual([]);
    expect(epl.topScorers).toEqual([]);
    expect(epl.fixtures).toEqual([]);
    expect(epl.unavailable).toBe(true);
    expect(epl.source).toBe('unavailable');
    expect(epl.error).toContain('Free plans do not have access to this season');
    expect(requestedUrls.some((u) => u.includes('season=2024'))).toBe(false);
  });

  it('verifies leagueId + season across standings, top scorers, and fixtures for all four competitions', async () => {
    const configs = [
      { slug: 'botola-pro' as const, id: 200, name: 'Botola Pro', country: 'Morocco', season: 2026, team: 'Raja CA', scorer: 'Noufel Zerhouni' },
      { slug: 'premier-league' as const, id: 39, name: 'Premier League', country: 'England', season: 2026, team: 'Arsenal', scorer: 'Bukayo Saka' },
      { slug: 'la-liga' as const, id: 140, name: 'La Liga', country: 'Spain', season: 2026, team: 'Real Madrid', scorer: 'Kylian Mbappe' },
      { slug: 'champions-league' as const, id: 2, name: 'UEFA Champions League', country: 'World', season: 2026, team: 'Inter', scorer: 'Lautaro Martinez' },
    ];

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      const parsed = new URL(url);
      const id = Number(parsed.searchParams.get('id') || parsed.searchParams.get('league'));
      const cfg = configs.find((c) => c.id === id);
      if (!cfg) return jsonResponse({ results: 0, errors: [], response: [] });

      if (parsed.pathname.endsWith('/leagues')) {
        return jsonResponse({
          results: 1,
          errors: [],
          response: [
            {
              league: { id: cfg.id, name: cfg.name, type: 'League' },
              country: { name: cfg.country },
              seasons: [{ year: cfg.season, start: '2026-08-01', end: '2027-06-01', current: true }],
            },
          ],
        });
      }

      if (parsed.pathname.endsWith('/standings')) {
        return jsonResponse({
          results: 1,
          errors: [],
          response: [
            {
              league: {
                id: cfg.id,
                season: cfg.season,
                standings: [
                  [
                    {
                      rank: 1,
                      team: { id: cfg.id * 10 + 1, name: cfg.team },
                      points: 30,
                      goalsDiff: 14,
                      form: 'WWWWW',
                      description: 'Promotion - Champions League',
                      all: { played: 12, win: 9, draw: 3, lose: 0, goals: { for: 24, against: 10 } },
                    },
                  ],
                ],
              },
            },
          ],
        });
      }

      if (parsed.pathname.endsWith('/players/topscorers')) {
        return jsonResponse({
          results: 2,
          errors: [],
          response: [
            {
              player: { id: cfg.id * 100 + 1, name: cfg.scorer, nationality: cfg.country },
              statistics: [
                {
                  team: { id: cfg.id * 10 + 1, name: cfg.team },
                  league: { id: cfg.id, name: cfg.name, season: cfg.season },
                  games: { appearences: 12 },
                  goals: { total: 11, assists: 4 },
                },
              ],
            },
            // Cross-competition / wrong-season entry that MUST be filtered out
            {
              player: { id: 999999, name: 'Wrong Competition Player', nationality: 'Unknown' },
              statistics: [
                {
                  team: { id: 888888, name: 'Other Club' },
                  league: { id: 999, name: 'Other League', season: 2024 },
                  games: { appearences: 30 },
                  goals: { total: 40, assists: 10 },
                },
              ],
            },
          ],
        });
      }

      if (parsed.pathname.endsWith('/fixtures')) {
        return jsonResponse({
          results: 2,
          errors: [],
          response: [
            {
              fixture: {
                id: cfg.id * 1000 + 1,
                date: '2026-09-15T18:00:00+00:00',
                status: { short: 'NS', elapsed: null },
              },
              league: { id: cfg.id, name: cfg.name, season: cfg.season, round: 'Round 13' },
              teams: {
                home: { id: cfg.id * 10 + 1, name: cfg.team },
                away: { id: cfg.id * 10 + 2, name: `${cfg.team} B` },
              },
              goals: { home: null, away: null },
              score: { halftime: { home: null, away: null } },
            },
            // Old-season fixture that MUST NOT be mixed into current season
            {
              fixture: {
                id: cfg.id * 1000 + 99,
                date: '2024-09-15T18:00:00+00:00',
                status: { short: 'FT', elapsed: 90 },
              },
              league: { id: cfg.id, name: cfg.name, season: 2024, round: 'Old Season' },
              teams: {
                home: { id: cfg.id * 10 + 1, name: cfg.team },
                away: { id: cfg.id * 10 + 2, name: `${cfg.team} B` },
              },
              goals: { home: 2, away: 0 },
              score: { halftime: { home: 1, away: 0 } },
            },
          ],
        });
      }

      return jsonResponse({ results: 0, errors: [], response: [] });
    }) as typeof fetch;

    for (const cfg of configs) {
      const data = await getLeagueStandings(cfg.slug);
      expect(data.league.id).toBe(cfg.id);
      expect(data.season).toBe(cfg.season);
      expect(data.source).toBe('api-football');
      expect(data.unavailable).toBe(false);
      expect(data.standings).toHaveLength(1);
      expect(data.standings[0].team.name.en).toBe(cfg.team);
      expect(data.topScorers).toHaveLength(1);
      expect(data.topScorers[0].playerName).toBe(cfg.scorer);
      expect(data.fixtures).toHaveLength(1);
      expect(data.fixtures[0].season).toBe(cfg.season);
      expect(data.fixtures[0].kickoffIso).toBe('2026-09-15T18:00:00+00:00');
      expect(data.fixtures[0].kickoffTime).toBe('19:00');
    }
  });

  it('never serves mock matches or mock live scores when API-Football is unavailable', async () => {
    globalThis.fetch = (async () =>
      jsonResponse({
        results: 0,
        errors: { requests: 'Service temporarily unavailable' },
        response: [],
      })) as typeof fetch;

    const fixtures = await getMatchesByDate('2026-12-15');
    expect(fixtures.matches).toEqual([]);
    expect(fixtures.source).toBe('unavailable');
    expect(fixtures.unavailable).toBe(true);
    expect(fixtures.error).toContain('Service temporarily unavailable');

    const live = await getLiveMatches();
    expect(live.matches).toEqual([]);
    expect(live.source).toBe('unavailable');
    expect(live.unavailable).toBe(true);
  });

  it('accurately distinguishes LIVE, FINISHED, POSTPONED (PST/CANC/SUSP), and UPCOMING statuses', () => {
    expect(mapApiFootballStatus('1H')).toBe('LIVE');
    expect(mapApiFootballStatus('HT')).toBe('LIVE');
    expect(mapApiFootballStatus('2H')).toBe('LIVE');
    expect(mapApiFootballStatus('FT')).toBe('FINISHED');
    expect(mapApiFootballStatus('AET')).toBe('FINISHED');
    expect(mapApiFootballStatus('PEN')).toBe('FINISHED');
    expect(mapApiFootballStatus('PST')).toBe('POSTPONED');
    expect(mapApiFootballStatus('CANC')).toBe('POSTPONED');
    expect(mapApiFootballStatus('SUSP')).toBe('POSTPONED');
    expect(mapApiFootballStatus('ABD')).toBe('POSTPONED');
    expect(mapApiFootballStatus('NS')).toBe('UPCOMING');
    expect(mapApiFootballStatus('TBD')).toBe('UPCOMING');

    const mapped = mapApiFootballFixtures([
      {
        fixture: { id: 5001, date: '2026-12-15T18:00:00+00:00', status: { short: 'PST', elapsed: null } },
        league: { id: 39, name: 'Premier League', season: 2026 },
        teams: { home: { id: 40, name: 'Liverpool' }, away: { id: 42, name: 'Arsenal' } },
        goals: { home: null, away: null },
        score: {},
      },
    ]);
    expect(mapped[0].status).toBe('POSTPONED');
    expect(mapped[0].statusCode).toBe('PST');
    expect(isMatchInLiveWindow(mapped[0], Date.parse('2026-12-15T18:10:00+00:00'))).toBe(false);
  });

  it('builds cache keys with endpoint, leagueId, season, and parameters, and never leaks secrets in diagnostics', async () => {
    const keyA = buildCacheKey('/standings', { leagueId: 39, season: 2025 });
    const keyB = buildCacheKey('/standings', { leagueId: 39, season: 2026 });
    const keyC = buildCacheKey('/fixtures', { leagueId: 39, season: 2026, timezone: 'Africa/Casablanca' });

    expect(keyA).not.toBe(keyB);
    expect(keyB).toContain('endpoint=/standings');
    expect(keyB).toContain('leagueId=39');
    expect(keyB).toContain('season=2026');
    expect(keyC).toContain('timezone=Africa/Casablanca');

    globalThis.fetch = (async () =>
      jsonResponse({
        results: 0,
        errors: { plan: 'Free plans do not have access to this season, try from 2022 to 2024.' },
        response: [],
      })) as typeof fetch;

    await getCurrentSeason(140);
    const snapshot = await getDebugSnapshot();
    const serialized = JSON.stringify(snapshot);

    expect(snapshot.apiKeyConfigured).toBe(true);
    expect(snapshot.apiKeySource).toBe('process-env');
    expect(snapshot.timezone).toBe('Africa/Casablanca');
    expect(snapshot.recentRequests.length).toBeGreaterThan(0);
    expect(snapshot.recentRequests[0].endpoint).toContain('/leagues?id=140');
    expect(snapshot.recentRequests[0].leagueId).toBe(140);
    expect(serialized).not.toContain('test-secret-api-key-value');
    expect(serialized).not.toContain('x-apisports-key');
  });

  it('handles cross-midnight live matches by checking yesterday Morocco fixtures when today has none in window', async () => {
    const today = getMoroccoDateString();
    const yesterday = shiftMoroccoDate(today, -1);
    const kickoffIso = new Date(Date.now() - 75 * 60_000).toISOString();
    const requestedUrls: string[] = [];

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      requestedUrls.push(url);

      if (url.includes(`date=${today}`)) {
        return jsonResponse({ results: 0, errors: [], response: [] });
      }

      if (url.includes(`date=${yesterday}`)) {
        return jsonResponse({
          results: 1,
          errors: [],
          response: [
            {
              fixture: { id: 777001, date: kickoffIso, status: { short: 'NS', elapsed: null } },
              league: { id: 39, name: 'Premier League', season: 2026, round: 'Matchweek 16' },
              teams: {
                home: { id: 64, name: 'Hull City' },
                away: { id: 47, name: 'Tottenham' },
              },
              goals: { home: null, away: null },
              score: {},
            },
          ],
        });
      }

      if (url.includes('/fixtures?live=all')) {
        return jsonResponse({
          results: 1,
          errors: [],
          response: [
            {
              fixture: { id: 777001, date: kickoffIso, status: { short: '2H', elapsed: 75 } },
              league: { id: 39, name: 'Premier League', season: 2026, round: 'Matchweek 16' },
              teams: {
                home: { id: 64, name: 'Hull City' },
                away: { id: 47, name: 'Tottenham' },
              },
              goals: { home: 2, away: 0 },
              score: { halftime: { home: 1, away: 0 } },
            },
          ],
        });
      }

      return jsonResponse({ results: 0, errors: [], response: [] });
    }) as typeof fetch;

    const live = await getLiveMatches();
    expect(requestedUrls.some((u) => u.includes(`date=${yesterday}`))).toBe(true);
    expect(requestedUrls.some((u) => u.includes('/fixtures?live=all'))).toBe(true);
    expect(live.inLiveWindow).toBe(true);
    expect(live.matches).toHaveLength(1);
    expect(live.matches[0].status).toBe('LIVE');
    expect(live.matches[0].homeScore).toBe(2);

    const updatedYesterday = await getMatchesByDate(yesterday);
    expect(updatedYesterday.matches[0].status).toBe('LIVE');
    expect(updatedYesterday.matches[0].homeScore).toBe(2);
  });

  it('rejects legacy mock team/player IDs and dynamically loads verified API-Football teams and players', async () => {
    expect(await getTeamById('raja')).toBeNull();
    expect(await getPlayerById('hakimi')).toBeNull();
    const emptySearch = await searchAll('raja');
    expect(emptySearch.teams).toEqual([]);
    expect(emptySearch.players).toEqual([]);

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url.includes('/teams?id=64')) {
        return jsonResponse({
          results: 1,
          errors: [],
          response: [
            {
              team: { id: 64, name: 'Hull City', founded: 1904, country: 'England', logo: 'https://media.api-sports.io/football/teams/64.png' },
              venue: { name: 'MKM Stadium' },
            },
          ],
        });
      }

      if (url.includes('/leagues?team=64')) {
        return jsonResponse({
          results: 1,
          errors: [],
          response: [{ league: { id: 39, name: 'Premier League', type: 'League' } }],
        });
      }

      if (url.includes('/players/squads?team=64')) {
        return jsonResponse({
          results: 1,
          errors: [],
          response: [
            {
              team: { id: 64, name: 'Hull City' },
              players: [{ id: 19001, name: 'Jarrod Bowen', age: 27, number: 20, position: 'Attacker' }],
            },
          ],
        });
      }

      if (url.includes('/players/profiles?player=88001')) {
        return jsonResponse({
          results: 1,
          errors: [],
          response: [
            {
              player: {
                id: 88001,
                name: 'Lamine Yamal',
                age: 19,
                nationality: 'Spain',
                height: '180 cm',
                number: 19,
                position: 'Attacker',
              },
            },
          ],
        });
      }

      return jsonResponse({ results: 0, errors: [], response: [] });
    }) as typeof fetch;

    const teamData = await getTeamById('af-team-64');
    expect(teamData).not.toBeNull();
    expect(teamData?.team.name.ar).toBe('هال سيتي');
    expect(teamData?.team.leagueSlug).toBe('premier-league');
    expect(teamData?.squad).toHaveLength(1);
    expect(teamData?.squad[0].id).toBe('af-player-19001');

    const squadPlayer = await getPlayerById('af-player-19001');
    expect(squadPlayer).not.toBeNull();
    expect(squadPlayer?.player.name.en).toBe('Jarrod Bowen');
    expect(squadPlayer?.team?.id).toBe('af-team-64');

    const profilePlayer = await getPlayerById('af-player-88001');
    expect(profilePlayer).not.toBeNull();
    expect(profilePlayer?.player.name.en).toBe('Lamine Yamal');
    expect(profilePlayer?.player.heightCm).toBe(180);

    const searchAfterCache = await searchAll('hull');
    expect(searchAfterCache.teams.some((t) => t.id === 'af-team-64')).toBe(true);
    const searchPlayerAfterCache = await searchAll('bowen');
    expect(searchPlayerAfterCache.players.some((p) => p.id === 'af-player-19001')).toBe(true);

    expect(translateTeamName('Hull City', 'ar')).toBe('هال سيتي');
    expect(translateTeamName('Elche', 'ar')).toBe('إلتشي');
    expect(translateTeamName('Kawkab Marrakech', 'ar')).toBe('الكوكب المراكشي');
  });

  it('never returns 404 on HTTP 429 for verified af-team-* or af-player-* and preserves stale cached data', async () => {
    // 1) Uncached team & player under HTTP 429 -> status: rate_limited (HTTP 429, not 404)
    globalThis.fetch = (async () =>
      jsonResponse(
        {
          results: 0,
          errors: { rateLimit: 'Too many requests. Your rate limit is 10 requests per minute.' },
          response: [],
        },
        429
      )) as typeof fetch;

    const teamRateLimited = await getTeamDetailResult('af-team-64');
    expect(teamRateLimited.status).toBe('rate_limited');
    expect(teamRateLimited.rateLimited).toBe(true);
    expect(teamRateLimited.team).toBeNull();

    const teamApiRes = await getTeamRoute(new NextRequest('http://localhost/api/teams/af-team-64'), {
      params: Promise.resolve({ id: 'af-team-64' }),
    });
    expect(teamApiRes.status).toBe(429);
    const teamApiJson = (await teamApiRes.json()) as { rateLimited?: boolean };
    expect(teamApiJson.rateLimited).toBe(true);

    // Wait out? No need: simulate cooldown clear + player uncached rate limit
    clearFootballCachesForTest();
    const playerRateLimited = await getPlayerDetailResult('af-player-2930');
    expect(playerRateLimited.status).toBe('rate_limited');
    expect(playerRateLimited.rateLimited).toBe(true);
    expect(playerRateLimited.player).toBeNull();

    const playerApiRes = await getPlayerRoute(
      new NextRequest('http://localhost/api/players/af-player-2930'),
      { params: Promise.resolve({ id: 'af-player-2930' }) }
    );
    expect(playerApiRes.status).toBe(429);

    // Legacy non-API IDs still return 404
    const legacyTeamRes = await getTeamRoute(new NextRequest('http://localhost/api/teams/raja'), {
      params: Promise.resolve({ id: 'raja' }),
    });
    expect(legacyTeamRes.status).toBe(404);

    // 2) Populate fresh cache then expire it, and verify HTTP 429 serves stale cached data instead of 404
    clearFootballCachesForTest();
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/teams?id=64')) {
        return jsonResponse({
          results: 1,
          errors: [],
          response: [{ team: { id: 64, name: 'Hull City', founded: 1904, country: 'England' } }],
        });
      }
      if (url.includes('/players/profiles?player=2930')) {
        return jsonResponse({
          results: 1,
          errors: [],
          response: [{ player: { id: 2930, name: 'Test Player', age: 25, number: 9, position: 'Attacker' } }],
        });
      }
      return jsonResponse({ results: 0, errors: [], response: [] });
    }) as typeof fetch;

    const seededTeam = await getTeamDetailResult('af-team-64');
    expect(seededTeam.status).toBe('ok');
    const seededPlayer = await getPlayerDetailResult('af-player-2930');
    expect(seededPlayer.status).toBe('ok');

    // Expire freshCache only, keeping staleCache intact
    const store = getSharedFootballStore();
    store.freshCache.clear();

    // Now API returns 429
    globalThis.fetch = (async () =>
      jsonResponse(
        {
          results: 0,
          errors: { rateLimit: 'Too many requests. Your rate limit is 10 requests per minute.' },
          response: [],
        },
        429
      )) as typeof fetch;

    const fallbackTeam = await getTeamDetailResult('af-team-64');
    expect(fallbackTeam.status).toBe('ok');
    expect(fallbackTeam.source).toBe('cache');
    expect(fallbackTeam.delayed).toBe(true);
    expect(fallbackTeam.rateLimited).toBe(true);
    expect(fallbackTeam.team?.name.ar).toBe('هال سيتي');

    const fallbackPlayer = await getPlayerDetailResult('af-player-2930');
    expect(fallbackPlayer.status).toBe('ok');
    expect(fallbackPlayer.source).toBe('cache');
    expect(fallbackPlayer.delayed).toBe(true);
    expect(fallbackPlayer.rateLimited).toBe(true);
    expect(fallbackPlayer.player?.name.en).toBe('Test Player');
  });

  it('shares cache across route bundles via globalThis, bridges Cloudflare caches.default, and deduplicates concurrent API requests', async () => {
    const storeA = getSharedFootballStore();
    const storeB = getSharedFootballStore();
    expect(storeA.freshCache).toBe(storeB.freshCache);
    expect(storeA.staleCache).toBe(storeB.staleCache);
    expect(storeA.seasonCache).toBe(storeB.seasonCache);

    // Mock Cloudflare Workers caches.default
    const origCaches = (globalThis as unknown as { caches?: unknown }).caches;
    const edgeStore = new Map<string, Response>();
    (globalThis as unknown as { caches: unknown }).caches = {
      default: {
        async match(req: Request) {
          const hit = edgeStore.get(req.url);
          return hit ? hit.clone() : undefined;
        },
        async put(req: Request, res: Response) {
          edgeStore.set(req.url, res.clone());
        },
      },
    };

    try {
      let teamFetchCount = 0;
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/teams?id=64')) {
          teamFetchCount += 1;
          await new Promise((r) => setTimeout(r, 15));
          return jsonResponse({
            results: 1,
            errors: [],
            response: [{ team: { id: 64, name: 'Hull City', founded: 1904, country: 'England' } }],
          });
        }
        return jsonResponse({ results: 0, errors: [], response: [] });
      }) as typeof fetch;

      // Concurrent requests must deduplicate into 1 upstream /teams?id=64 fetch
      const [r1, r2] = await Promise.all([
        getTeamDetailResult('af-team-64'),
        getTeamDetailResult('af-team-64'),
      ]);
      expect(r1.status).toBe('ok');
      expect(r2.status).toBe('ok');
      expect(teamFetchCount).toBe(1);
      expect(edgeStore.size).toBeGreaterThan(0);

      // Simulate a completely fresh Workers isolate by wiping in-memory caches
      storeA.freshCache.clear();
      storeA.staleCache.clear();

      // Should hydrate from Cloudflare caches.default with 0 extra fetch calls
      const r3 = await getTeamDetailResult('af-team-64');
      expect(r3.status).toBe('ok');
      expect(r3.team?.id).toBe('af-team-64');
      expect(teamFetchCount).toBe(1);
    } finally {
      (globalThis as unknown as { caches?: unknown }).caches = origCaches;
    }
  });

  it('supports Arabic club live search and avoids legacy mock examples in search prompts', async () => {
    for (const loc of ['ar', 'fr', 'en'] as const) {
      const prompt = getDictionary(loc).search.emptyPrompt;
      expect(prompt).not.toContain('الرجاء');
      expect(prompt).not.toContain('الوداد');
      expect(prompt).not.toContain('حكيمي');
      expect(prompt.toLowerCase()).not.toContain('raja');
      expect(prompt.toLowerCase()).not.toContain('wydad');
      expect(prompt.toLowerCase()).not.toContain('hakimi');
    }

    expect(resolveEnglishSearchFromArabic('برشلونة')).toBe('barcelona');
    expect(resolveEnglishSearchFromArabic('ارسنال')).toBe('arsenal');

    let searchedUrl = '';
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/teams?search=')) {
        searchedUrl = url;
        return jsonResponse({
          results: 1,
          errors: [],
          response: [
            {
              team: { id: 529, name: 'Barcelona', country: 'Spain', founded: 1899 },
              venue: { name: 'Spotify Camp Nou' },
            },
          ],
        });
      }
      return jsonResponse({ results: 0, errors: [], response: [] });
    }) as typeof fetch;

    const res = await searchAll('برشلونة');
    expect(searchedUrl).toContain('/teams?search=barcelona');
    expect(res.teams).toHaveLength(1);
    expect(res.teams[0].id).toBe('af-team-529');
    expect(res.teams[0].name.ar).toBe('برشلونة');
  });
});
