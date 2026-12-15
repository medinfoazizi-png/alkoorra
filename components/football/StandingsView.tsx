'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import type {
  CompetitionSlug,
  LeagueInfo,
  Match,
  SectionStatus,
  StandingsRow,
  TopScorer,
} from '@/lib/types';
import { useApp } from '@/components/providers/AppProvider';
import { tLoc } from '@/lib/utils';
import { formatNumber } from '@/lib/format';
import { getTeamDisplayName } from '@/lib/data/team-translations';
import { TeamCrest } from './TeamCrest';
import { MatchCard } from './MatchCard';

type SubTab = 'table' | 'scorers' | 'fixtures';

type SectionStatusMap = {
  standings: SectionStatus;
  topScorers: SectionStatus;
  fixtures: SectionStatus;
};

export function StandingsView({
  leagues,
  initialLeague,
  initialStandings,
  initialScorers,
  initialFixtures,
  initialDelayed = false,
  initialUnavailable = false,
  initialError = null,
  initialSectionStatus,
}: {
  leagues: LeagueInfo[];
  initialLeague: LeagueInfo;
  initialStandings: StandingsRow[];
  initialScorers: TopScorer[];
  initialFixtures: Match[];
  initialDelayed?: boolean;
  initialUnavailable?: boolean;
  initialError?: string | null;
  initialSectionStatus?: SectionStatusMap;
}) {
  const { locale, dir, dict } = useApp();
  const [selectedSlug, setSelectedSlug] = useState<CompetitionSlug>(initialLeague.slug);
  const [resolvedSeason, setResolvedSeason] = useState<number | null>(initialLeague.season);
  const [standings, setStandings] = useState<StandingsRow[]>(initialStandings);
  const [scorers, setScorers] = useState<TopScorer[]>(initialScorers);
  const [fixtures, setFixtures] = useState<Match[]>(initialFixtures);
  const [delayed, setDelayed] = useState(initialDelayed);
  const [unavailable, setUnavailable] = useState(initialUnavailable);
  const [apiError, setApiError] = useState<string | null>(initialError);
  const [sectionStatus, setSectionStatus] = useState<SectionStatusMap | undefined>(
    initialSectionStatus
  );
  const [tab, setTab] = useState<SubTab>('table');
  const [loading, setLoading] = useState(false);

  const activeLeague = leagues.find((l) => l.slug === selectedSlug) || initialLeague;

  const handleSelectLeague = async (slug: CompetitionSlug) => {
    setSelectedSlug(slug);
    setLoading(true);
    try {
      const res = await fetch(`/api/standings?league=${encodeURIComponent(slug)}`);
      if (!res.ok) {
        setDelayed(true);
        setUnavailable(true);
        setApiError(`HTTP ${res.status}`);
        return;
      }
      const json = (await res.json()) as {
        season?: number | null;
        standings: StandingsRow[];
        topScorers: TopScorer[];
        fixtures: Match[];
        delayed?: boolean;
        unavailable?: boolean;
        error?: string;
        sectionStatus?: SectionStatusMap;
      };
      setResolvedSeason(typeof json.season === 'number' ? json.season : null);
      setStandings(json.standings ?? []);
      setScorers(json.topScorers ?? []);
      setFixtures(json.fixtures ?? []);
      setDelayed(Boolean(json.delayed));
      setUnavailable(Boolean(json.unavailable));
      setSectionStatus(json.sectionStatus);
      setApiError(json.error ?? null);
    } catch {
      setDelayed(true);
      setUnavailable(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A1A] dark:text-white text-balance">
          {dict.standings.title}
        </h1>
        <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
          {dict.standings.subtitle}
        </p>
      </div>

      {/* Competition Selector */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {leagues.map((l) => {
          const active = l.slug === selectedSlug;
          return (
            <button
              key={l.slug}
              type="button"
              onClick={() => handleSelectLeague(l.slug)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? 'border-[#931800] bg-[#931800] text-white'
                  : 'border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] text-[#1A1A1A] dark:text-slate-300 hover:border-[#931800]'
              }`}
            >
              {tLoc(l.name, locale)}
            </button>
          );
        })}
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-1 rounded-xl bg-white dark:bg-[#1C1C1C] p-1 border border-[#E5E7EB] dark:border-[#2E2E2E]">
          {(['table', 'scorers', 'fixtures'] as SubTab[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                tab === item
                  ? 'bg-[#931800] text-white'
                  : 'text-[#6B7280] dark:text-slate-400 hover:text-[#1A1A1A] dark:hover:text-white'
              }`}
            >
              {item === 'table'
                ? dict.standings.tableTab
                : item === 'scorers'
                  ? dict.standings.scorersTab
                  : dict.standings.fixturesTab}
            </button>
          ))}
        </div>

        <span className="text-xs font-bold text-[#6B7280] dark:text-slate-400">
          {tLoc(activeLeague.name, locale)} ·{' '}
          {resolvedSeason !== null
            ? formatNumber(resolvedSeason, locale)
            : dict.standings.seasonUnavailable}
        </span>
      </div>

      {(delayed || unavailable || apiError) && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold">
              {unavailable || sectionStatus?.standings?.unavailable
                ? dict.standings.unavailable
                : dict.matches.dataDelayedNotice}
            </p>
            {apiError && <p className="text-[11px] opacity-85">{apiError}</p>}
          </div>
        </div>
      )}

      {/* Main Panel */}
      <div
        className={`overflow-hidden rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] shadow-xs transition-opacity ${
          loading ? 'opacity-60' : 'opacity-100'
        }`}
      >
        {tab === 'table' && (
          <>
            <div dir={dir} className="overflow-x-auto">
              <table dir={dir} className="w-full text-start border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#161616] text-xs text-[#6B7280] dark:text-slate-400">
                    <th className="py-3 px-3 text-center w-10">{dict.standings.rank}</th>
                    <th className="py-3 px-3 text-start">{dict.standings.team}</th>
                    <th className="py-3 px-2 text-center font-mono-nums">{dict.standings.played}</th>
                    <th className="py-3 px-2 text-center font-mono-nums">{dict.standings.won}</th>
                    <th className="py-3 px-2 text-center font-mono-nums">{dict.standings.drawn}</th>
                    <th className="py-3 px-2 text-center font-mono-nums">{dict.standings.lost}</th>
                    <th className="py-3 px-2 text-center font-mono-nums hidden sm:table-cell">{dict.standings.gfGa}</th>
                    <th className="py-3 px-2 text-center font-mono-nums">{dict.standings.gd}</th>
                    <th className="py-3 px-3 text-center font-mono-nums font-bold">{dict.standings.points}</th>
                    <th className="py-3 px-3 text-center hidden md:table-cell">{dict.standings.form}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5F5F5] dark:divide-[#262626]">
                  {standings.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        className="py-10 px-4 text-center text-sm text-[#6B7280] dark:text-slate-400"
                      >
                        {sectionStatus?.standings?.unavailable || unavailable
                          ? dict.standings.unavailable
                          : dict.matches.noMatches}
                      </td>
                    </tr>
                  ) : (
                    standings.map((row) => (
                      <tr
                        key={row.team.id}
                        className="hover:bg-[#F5F5F5]/60 dark:hover:bg-[#242424] transition-colors"
                      >
                        <td className="py-3 px-3 text-center font-mono-nums font-bold text-xs">
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-md ${
                              row.zone === 'champions'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : row.zone === 'continental'
                                  ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                                  : row.zone === 'relegation'
                                    ? 'bg-[#931800]/15 text-[#931800] dark:bg-[#931800]/30 dark:text-[#ff6b4a]'
                                    : 'text-[#6B7280] dark:text-slate-400'
                            }`}
                          >
                            {formatNumber(row.rank, locale)}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <Link
                            href={`/teams/${row.team.id}`}
                            className="flex items-center gap-2.5 min-w-0 font-bold text-[#1A1A1A] dark:text-slate-100 hover:text-[#931800] dark:hover:text-[#ff6b4a]"
                          >
                            <TeamCrest team={row.team} size={24} />
                            <span className="min-w-0 leading-snug line-clamp-2 break-words">
                              <bdi>{getTeamDisplayName(row.team, locale)}</bdi>
                            </span>
                          </Link>
                        </td>
                        <td className="py-3 px-2 text-center font-mono-nums text-[#6B7280] dark:text-slate-300">
                          {formatNumber(row.played, locale)}
                        </td>
                        <td className="py-3 px-2 text-center font-mono-nums text-[#6B7280] dark:text-slate-300">
                          {formatNumber(row.won, locale)}
                        </td>
                        <td className="py-3 px-2 text-center font-mono-nums text-[#6B7280] dark:text-slate-300">
                          {formatNumber(row.drawn, locale)}
                        </td>
                        <td className="py-3 px-2 text-center font-mono-nums text-[#6B7280] dark:text-slate-300">
                          {formatNumber(row.lost, locale)}
                        </td>
                        <td className="py-3 px-2 text-center font-mono-nums text-[#6B7280] dark:text-slate-400 hidden sm:table-cell">
                          <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                            {formatNumber(row.goalsFor, locale)}:{formatNumber(row.goalsAgainst, locale)}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-center font-mono-nums text-[#6B7280] dark:text-slate-300">
                          <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                            {row.goalDiff > 0
                              ? `+${formatNumber(row.goalDiff, locale)}`
                              : formatNumber(row.goalDiff, locale)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-mono-nums font-extrabold text-[#1A1A1A] dark:text-white">
                          {formatNumber(row.points, locale)}
                        </td>
                        <td className="py-3 px-3 hidden md:table-cell">
                          <div className="flex items-center justify-center gap-1">
                            {row.form.map((f, i) => (
                              <span
                                key={i}
                                className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold text-white ${
                                  f === 'W'
                                    ? 'bg-emerald-600'
                                    : f === 'D'
                                      ? 'bg-[#6B7280]'
                                      : 'bg-[#931800]'
                                }`}
                              >
                                {f}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Zone Legend */}
            <div className="flex flex-wrap items-center gap-4 border-t border-[#E5E7EB] dark:border-[#2E2E2E] px-4 py-3 text-xs text-[#6B7280] dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                {dict.standings.championsZone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-sky-600" />
                {dict.standings.continentalZone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#931800]" />
                {dict.standings.relegationZone}
              </span>
            </div>
          </>
        )}

        {tab === 'scorers' && (
          <div dir={dir} className="overflow-x-auto">
            <table dir={dir} className="w-full text-start border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#161616] text-xs text-[#6B7280] dark:text-slate-400">
                  <th className="py-3 px-4 text-center w-12">{dict.standings.rank}</th>
                  <th className="py-3 px-4 text-start">{dict.standings.player}</th>
                  <th className="py-3 px-4 text-start">{dict.standings.team}</th>
                  <th className="py-3 px-3 text-center font-mono-nums">{dict.standings.apps}</th>
                  <th className="py-3 px-3 text-center font-mono-nums">{dict.standings.assists}</th>
                  <th className="py-3 px-4 text-center font-mono-nums font-bold">{dict.standings.goals}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F5F5] dark:divide-[#262626]">
                {scorers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 px-4 text-center text-sm text-[#6B7280] dark:text-slate-400"
                    >
                      {sectionStatus?.topScorers?.unavailable || unavailable
                        ? dict.standings.scorersUnavailable
                        : dict.standings.noScorers}
                    </td>
                  </tr>
                ) : (
                  scorers.map((s) => (
                    <tr
                      key={`${s.playerId}-${s.rank}`}
                      className="hover:bg-[#F5F5F5]/60 dark:hover:bg-[#242424] transition-colors"
                    >
                      <td className="py-3 px-4 text-center font-mono-nums font-bold text-[#6B7280] dark:text-slate-300">
                        {formatNumber(s.rank, locale)}
                      </td>
                      <td className="py-3 px-4 font-bold text-[#1A1A1A] dark:text-slate-100">
                        <Link
                          href={`/players/${s.playerId}`}
                          className="hover:text-[#931800] dark:hover:text-[#ff6b4a]"
                        >
                          {s.playerName}
                        </Link>
                        <span className="block text-xs font-normal text-[#6B7280] dark:text-slate-400">
                          {tLoc(s.nationality, locale)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          href={`/teams/${s.team.id}`}
                          className="inline-flex items-center gap-2 min-w-0 text-[#1A1A1A] dark:text-slate-200 hover:text-[#931800]"
                        >
                          <TeamCrest team={s.team} size={22} />
                          <span className="min-w-0 leading-snug line-clamp-2 break-words">
                            <bdi>{getTeamDisplayName(s.team, locale)}</bdi>
                          </span>
                        </Link>
                      </td>
                      <td className="py-3 px-3 text-center font-mono-nums text-[#6B7280] dark:text-slate-300">
                        {formatNumber(s.appearances, locale)}
                      </td>
                      <td className="py-3 px-3 text-center font-mono-nums text-[#6B7280] dark:text-slate-300">
                        {formatNumber(s.assists, locale)}
                      </td>
                      <td className="py-3 px-4 text-center font-mono-nums font-extrabold text-[#931800] dark:text-[#ff6b4a]">
                        {formatNumber(s.goals, locale)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'fixtures' && (
          <div className="p-3 space-y-2.5">
            {fixtures.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6B7280] dark:text-slate-400">
                {sectionStatus?.fixtures?.unavailable || unavailable
                  ? dict.standings.fixturesUnavailable
                  : dict.matches.noMatches}
              </p>
            ) : (
              fixtures.map((m) => <MatchCard key={m.id} match={m} league={activeLeague} />)
            )}
          </div>
        )}
      </div>
    </div>
  );
}
