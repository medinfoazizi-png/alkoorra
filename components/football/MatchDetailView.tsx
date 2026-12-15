'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Mic, Star, Tv } from 'lucide-react';
import type { LeagueInfo, LineupPlayer, Locale, Match, MatchEvent } from '@/lib/types';
import { useApp } from '@/components/providers/AppProvider';
import { tLoc } from '@/lib/utils';
import { FOOTBALL_CONFIG } from '@/lib/config/football';
import {
  formatDate,
  formatFormation,
  formatMinute,
  formatNumber,
  formatStatValue,
  formatTime,
} from '@/lib/format';
import { getTeamDisplayName } from '@/lib/data/team-translations';
import { TeamCrest } from './TeamCrest';

type DetailTab = 'timeline' | 'lineups' | 'stats' | 'h2h' | 'report';

function PitchFormation({
  players,
  side,
  teamColor,
  locale,
}: {
  players: LineupPlayer[];
  side: 'home' | 'away';
  teamColor: string;
  locale: Locale;
}) {
  const gk = players.filter((p) => p.position === 'GK');
  const def = players.filter((p) => p.position === 'DEF');
  const mid = players.filter((p) => p.position === 'MID');
  const fwd = players.filter((p) => p.position === 'FWD');

  const rows = side === 'home' ? [gk, def, mid, fwd] : [fwd, mid, def, gk];

  return (
    <div className="flex flex-col justify-between gap-3 py-3">
      {rows.map((row, idx) => (
        <div key={idx} className="flex items-center justify-around gap-1">
          {row.map((player) => (
            <div
              key={player.id}
              className="flex flex-col items-center text-center min-w-[52px] max-w-[78px]"
            >
              <span
                style={{ backgroundColor: teamColor }}
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-xs font-extrabold text-white shadow-sm font-mono-nums"
              >
                {player.number > 0 ? formatNumber(player.number, locale) : '—'}
              </span>
              <span className="mt-1 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold text-white line-clamp-1 max-w-full">
                <bdi>{player.name}</bdi>
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function MatchDetailView({
  initialMatch,
  league,
}: {
  initialMatch: Match;
  league?: LeagueInfo;
}) {
  const { locale, dir, dict, isFavorite, toggleFavorite } = useApp();
  const [match, setMatch] = useState<Match>(initialMatch);
  const [tab, setTab] = useState<DetailTab>('timeline');

  useEffect(() => {
    if (match.status !== 'LIVE') return;
    const id = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/matches/${encodeURIComponent(match.id)}`);
        if (res.ok) {
          const json = (await res.json()) as { match?: Match };
          if (json.match) setMatch(json.match);
        }
      } catch {
        // ignore transient errors
      }
    }, FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS);
    return () => window.clearInterval(id);
  }, [match.id, match.status]);

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const homeFav = isFavorite(match.homeTeam.id);
  const awayFav = isFavorite(match.awayTeam.id);

  const renderEventLabel = (ev: MatchEvent) => {
    switch (ev.type) {
      case 'goal':
        return dict.matches.goal;
      case 'yellow':
        return dict.matches.yellowCard;
      case 'red':
        return dict.matches.redCard;
      case 'sub':
        return dict.matches.substitution;
      case 'var':
        return dict.matches.varCheck;
    }
  };

  const renderEventColor = (ev: MatchEvent) => {
    switch (ev.type) {
      case 'goal':
        return 'text-emerald-700 dark:text-emerald-400';
      case 'yellow':
        return 'text-amber-600 dark:text-amber-400';
      case 'red':
        return 'text-[#931800] dark:text-[#ff6b4a]';
      default:
        return 'text-[#6B7280] dark:text-slate-400';
    }
  };

  const tabs: { key: DetailTab; label: string }[] = [
    { key: 'timeline', label: dict.matches.timeline },
    { key: 'lineups', label: dict.matches.lineups },
    { key: 'stats', label: dict.matches.stats },
    { key: 'h2h', label: dict.matches.headToHead },
    { key: 'report', label: dict.matches.report },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-bold text-[#6B7280] dark:text-slate-300 hover:text-[#931800] dark:hover:text-[#ff6b4a] transition-colors"
        >
          <BackIcon className="h-4 w-4" />
          <span>{dict.actions.backToMatches}</span>
        </Link>

        {league && (
          <Link
            href={`/standings?league=${league.slug}`}
            className="text-xs font-bold text-[#931800] dark:text-[#ff6b4a] hover:underline"
          >
            {tLoc(league.name, locale)}
          </Link>
        )}
      </div>

      {/* Match Scoreboard Header */}
      <section
        dir={dir}
        className="rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] p-5 sm:p-7 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280] dark:text-slate-400 mb-6">
          <span>
            {formatDate(match.kickoffIso, locale)}
            {' · '}
            <bdi className="font-mono-nums font-semibold">
              {formatTime(match.kickoffIso || match.kickoffTime, locale)}
            </bdi>
            {match.round ? ` · ${tLoc(match.round, locale)}` : ''}
          </span>
          <span>
            {match.venue ? `${dict.matches.venue}: ${tLoc(match.venue, locale)}` : ''}
            {match.referee ? ` · ${dict.matches.referee}: ${match.referee}` : ''}
          </span>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-8">
          {/* Home Block: [Home Team + Home Score] (Right in RTL, Left in LTR) */}
          <div className="flex items-center justify-end gap-3 sm:gap-6 min-w-0">
            <div className="flex flex-col items-center text-center gap-3 min-w-0 flex-1">
              <Link href={`/teams/${match.homeTeam.id}`} className="group flex flex-col items-center gap-2 min-w-0 max-w-full">
                <TeamCrest team={match.homeTeam} size={56} />
                <span className="text-sm sm:text-base font-extrabold text-[#1A1A1A] dark:text-white group-hover:text-[#931800] transition-colors leading-snug line-clamp-2 break-words">
                  <bdi>{getTeamDisplayName(match.homeTeam, locale)}</bdi>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => toggleFavorite(match.homeTeam.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  homeFav
                    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'border-[#E5E7EB] dark:border-[#2E2E2E] text-[#6B7280] dark:text-slate-300 hover:border-[#931800]'
                }`}
              >
                <Star className={`h-3.5 w-3.5 ${homeFav ? 'fill-amber-400 text-amber-500' : ''}`} />
                <span>{homeFav ? dict.actions.following : dict.actions.follow}</span>
              </button>
            </div>
            {match.homeScore !== null && match.awayScore !== null && (
              <span
                className={`font-mono-nums text-3xl sm:text-5xl font-extrabold tracking-tight shrink-0 ${
                  match.status === 'LIVE'
                    ? 'text-[#931800] dark:text-[#ff6b4a]'
                    : 'text-[#1A1A1A] dark:text-white'
                }`}
              >
                {formatNumber(match.homeScore, locale)}
              </span>
            )}
          </div>

          {/* Center Status, Dash Separator or Kickoff Time */}
          <div className="flex flex-col items-center justify-center gap-2 shrink-0">
            {match.status === 'LIVE' ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#931800] dark:text-[#ff6b4a]">
                <span className="h-2 w-2 rounded-full bg-red-600 animate-pulse" />
                <span>{dict.matches.liveBadge}</span>
                {match.minute != null && (
                  <bdi className="font-mono-nums">{formatMinute(match.minute, locale)}</bdi>
                )}
              </span>
            ) : match.status === 'FINISHED' ? (
              <span className="text-xs font-bold text-[#374151] dark:text-slate-400">
                {dict.matches.finished}
              </span>
            ) : match.status === 'POSTPONED' ? (
              <span className="text-xs font-bold text-amber-700 dark:text-amber-400">
                {match.statusCode === 'CANC' || match.statusCode === 'ABD'
                  ? dict.matches.cancelled
                  : match.statusCode === 'SUSP' || match.statusCode === 'INT'
                    ? dict.matches.suspended
                    : dict.matches.postponed}
              </span>
            ) : (
              <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
                {dict.matches.upcoming}
              </span>
            )}

            {match.homeScore !== null && match.awayScore !== null ? (
              <>
                <span
                  aria-hidden="true"
                  className="font-mono-nums text-2xl sm:text-4xl font-extrabold text-[#6B7280] dark:text-slate-400 leading-none"
                >
                  -
                </span>
                <span className="font-mono-nums text-xs text-[#6B7280] dark:text-slate-400">
                  <bdi>{formatTime(match.kickoffIso || match.kickoffTime, locale)}</bdi>
                </span>
              </>
            ) : (
              <div className="font-mono-nums text-xl sm:text-3xl font-extrabold tracking-tight text-[#1A1A1A] dark:text-white">
                <bdi>{formatTime(match.kickoffIso || match.kickoffTime, locale)}</bdi>
              </div>
            )}

            {match.halftimeScore && (
              <span className="font-mono-nums text-xs text-[#6B7280] dark:text-slate-400 inline-flex items-center gap-1">
                <span>{dict.matches.halftime}:</span>
                <span>{formatNumber(match.halftimeScore.home, locale)}</span>
                <span>-</span>
                <span>{formatNumber(match.halftimeScore.away, locale)}</span>
              </span>
            )}
          </div>

          {/* Away Block: [Away Score + Away Team] (Left in RTL, Right in LTR) */}
          <div className="flex items-center justify-start gap-3 sm:gap-6 min-w-0">
            {match.homeScore !== null && match.awayScore !== null && (
              <span
                className={`font-mono-nums text-3xl sm:text-5xl font-extrabold tracking-tight shrink-0 ${
                  match.status === 'LIVE'
                    ? 'text-[#931800] dark:text-[#ff6b4a]'
                    : 'text-[#1A1A1A] dark:text-white'
                }`}
              >
                {formatNumber(match.awayScore, locale)}
              </span>
            )}
            <div className="flex flex-col items-center text-center gap-3 min-w-0 flex-1">
              <Link href={`/teams/${match.awayTeam.id}`} className="group flex flex-col items-center gap-2 min-w-0 max-w-full">
                <TeamCrest team={match.awayTeam} size={56} />
                <span className="text-sm sm:text-base font-extrabold text-[#1A1A1A] dark:text-white group-hover:text-[#931800] transition-colors leading-snug line-clamp-2 break-words">
                  <bdi>{getTeamDisplayName(match.awayTeam, locale)}</bdi>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => toggleFavorite(match.awayTeam.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  awayFav
                    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'border-[#E5E7EB] dark:border-[#2E2E2E] text-[#6B7280] dark:text-slate-300 hover:border-[#931800]'
                }`}
              >
                <Star className={`h-3.5 w-3.5 ${awayFav ? 'fill-amber-400 text-amber-500' : ''}`} />
                <span>{awayFav ? dict.actions.following : dict.actions.follow}</span>
              </button>
            </div>
          </div>
        </div>

        {/* TV Channels & Commentator Strip */}
        {(match.tvChannels?.length || match.commentator) && (
          <div className="mt-6 pt-4 border-t border-[#F5F5F5] dark:border-[#262626] flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#6B7280] dark:text-slate-300">
            {match.tvChannels && match.tvChannels.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <Tv className="h-4 w-4 text-[#931800] dark:text-[#ff6b4a]" />
                <span>
                  {dict.matches.channels}: <strong className="text-[#1A1A1A] dark:text-white">{match.tvChannels.join(' · ')}</strong>
                </span>
              </span>
            )}
            {match.commentator && (
              <span className="inline-flex items-center gap-1.5">
                <Mic className="h-4 w-4 text-[#931800] dark:text-[#ff6b4a]" />
                <span>
                  {dict.matches.commentator}: <strong className="text-[#1A1A1A] dark:text-white">{tLoc(match.commentator, locale)}</strong>
                </span>
              </span>
            )}
          </div>
        )}
      </section>

      {/* 5 Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto rounded-xl bg-white dark:bg-[#1C1C1C] p-1.5 border border-[#E5E7EB] dark:border-[#2E2E2E] shadow-xs">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === t.key
                ? 'bg-[#931800] text-white'
                : 'text-[#6B7280] dark:text-slate-300 hover:text-[#1A1A1A] dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <section className="rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] p-5 sm:p-6 shadow-xs">
        {tab === 'timeline' && (
          <div className="space-y-3">
            {!match.events || match.events.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#6B7280] dark:text-slate-400">
                {dict.matches.noEventsYet}
              </p>
            ) : (
              <div className="divide-y divide-[#F5F5F5] dark:divide-[#262626]">
                {match.events.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                    <div className="flex items-center gap-3">
                      <bdi className="font-mono-nums w-12 text-xs font-bold text-[#931800] dark:text-[#ff6b4a]">
                        {formatMinute(ev.minute, locale, ev.extraMinute)}
                      </bdi>
                      <div>
                        <p className="font-bold text-[#1A1A1A] dark:text-white">
                          {ev.playerId ? (
                            <Link
                              href={`/players/${ev.playerId}`}
                              className="hover:text-[#931800] underline-offset-4 hover:underline"
                            >
                              {ev.playerName}
                            </Link>
                          ) : (
                            ev.playerName
                          )}
                          {ev.assistName && (
                            <span className="text-xs font-normal text-[#6B7280] dark:text-slate-400">
                              {' '}
                              · {ev.assistName}
                            </span>
                          )}
                        </p>
                        <p className={`text-xs font-semibold ${renderEventColor(ev)}`}>
                          {renderEventLabel(ev)}
                        </p>
                      </div>
                    </div>

                    <span className="text-xs font-medium text-[#6B7280] dark:text-slate-400">
                      {ev.teamSide === 'home'
                        ? getTeamDisplayName(match.homeTeam, locale)
                        : getTeamDisplayName(match.awayTeam, locale)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'lineups' && (
          <div>
            {!match.lineups ? (
              <p className="py-6 text-center text-sm text-[#6B7280] dark:text-slate-400">
                {dict.matches.noEventsYet}
              </p>
            ) : (
              <div className="space-y-6">
                {/* Visual Pitch View */}
                <div className="relative overflow-hidden rounded-xl border-2 border-emerald-800/40 bg-gradient-to-b from-emerald-700 via-emerald-600 to-emerald-700 p-4 text-white">
                  {/* Pitch Markings */}
                  <div className="pointer-events-none absolute inset-3 border border-white/30 rounded-lg" />
                  <div className="pointer-events-none absolute inset-x-3 top-1/2 h-px bg-white/30" />
                  <div className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/30" />

                  <div className="relative z-10 space-y-6">
                    <div className="flex items-center justify-between text-xs font-bold bg-black/30 rounded-lg px-3 py-1.5">
                      <span>{getTeamDisplayName(match.homeTeam, locale)}</span>
                      <span dir="ltr" className="inline-block bidi-isolate font-mono-nums">
                        {formatFormation(match.lineups.homeFormation, locale)}
                      </span>
                    </div>

                    <PitchFormation
                      players={match.lineups.homeStarters}
                      side="home"
                      teamColor="#931800"
                      locale={locale}
                    />

                    <PitchFormation
                      players={match.lineups.awayStarters}
                      side="away"
                      teamColor="#1E293B"
                      locale={locale}
                    />

                    <div className="flex items-center justify-between text-xs font-bold bg-black/30 rounded-lg px-3 py-1.5">
                      <span>{getTeamDisplayName(match.awayTeam, locale)}</span>
                      <span dir="ltr" className="inline-block bidi-isolate font-mono-nums">
                        {formatFormation(match.lineups.awayFormation, locale)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Substitutes Lists */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                  <div>
                    <p className="text-xs font-bold text-[#6B7280] dark:text-slate-400 mb-2">
                      {getTeamDisplayName(match.homeTeam, locale)} · {dict.matches.substitutes}
                    </p>
                    <ul className="space-y-1.5 text-sm text-[#1A1A1A] dark:text-slate-200">
                      {match.lineups.homeSubstitutes.map((p) => (
                        <li key={p.id} className="flex items-center justify-between">
                          <span>
                            <span className="font-mono-nums inline-block w-7 text-xs text-[#6B7280]">
                              {p.number > 0 ? formatNumber(p.number, locale) : '—'}
                            </span>
                            {p.name}
                          </span>
                          <span className="text-xs text-[#6B7280]">{dict.teams.position[p.position]}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <p className="text-xs font-bold text-[#6B7280] dark:text-slate-400 mb-2">
                      {getTeamDisplayName(match.awayTeam, locale)} · {dict.matches.substitutes}
                    </p>
                    <ul className="space-y-1.5 text-sm text-[#1A1A1A] dark:text-slate-200">
                      {match.lineups.awaySubstitutes.map((p) => (
                        <li key={p.id} className="flex items-center justify-between">
                          <span>
                            <span className="font-mono-nums inline-block w-7 text-xs text-[#6B7280]">
                              {p.number > 0 ? formatNumber(p.number, locale) : '—'}
                            </span>
                            {p.name}
                          </span>
                          <span className="text-xs text-[#6B7280]">{dict.teams.position[p.position]}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'stats' && (
          <div className="space-y-4">
            {!match.stats || match.stats.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#6B7280] dark:text-slate-400">
                {dict.matches.noEventsYet}
              </p>
            ) : (
              match.stats.map((stat) => (
                <div key={stat.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
                    <span className="font-mono-nums text-[#931800] dark:text-[#ff6b4a]">
                      {formatStatValue(stat.home, locale)}
                    </span>
                    <span className="text-[#6B7280] dark:text-slate-300">
                      {tLoc(stat.label, locale)}
                    </span>
                    <span className="font-mono-nums text-[#1A1A1A] dark:text-slate-200">
                      {formatStatValue(stat.away, locale)}
                    </span>
                  </div>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#2A2A2A]">
                    <div
                      className="bg-[#931800] transition-all"
                      style={{ width: `${stat.homePercent ?? 50}%` }}
                    />
                    <div
                      className="bg-[#6B7280] dark:bg-slate-500 transition-all"
                      style={{ width: `${stat.awayPercent ?? 50}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'h2h' && (
          <div className="space-y-3">
            {!match.headToHead || match.headToHead.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#6B7280] dark:text-slate-400">
                {dict.matches.noH2HYet}
              </p>
            ) : (
              <div className="divide-y divide-[#F5F5F5] dark:divide-[#262626]">
                {match.headToHead.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <span className="text-xs text-[#6B7280] dark:text-slate-400">
                      {formatDate(item.date, locale, { includeYear: true })} · {tLoc(item.competition, locale)}
                    </span>
                    <div className="flex items-center gap-2.5 font-bold text-[#1A1A1A] dark:text-white">
                      <span>
                        <bdi>{tLoc(item.homeTeamName, locale)}</bdi>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono-nums rounded-lg bg-[#F5F5F5] dark:bg-[#262626] px-2.5 py-1 text-xs text-[#931800] dark:text-[#ff6b4a]">
                        <span>{formatNumber(item.homeScore, locale)}</span>
                        <span>-</span>
                        <span>{formatNumber(item.awayScore, locale)}</span>
                      </span>
                      <span>
                        <bdi>{tLoc(item.awayTeamName, locale)}</bdi>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'report' && (
          <div className="prose prose-slate dark:prose-invert max-w-none">
            {match.report ? (
              <p className="text-sm sm:text-base leading-relaxed text-[#1A1A1A] dark:text-slate-200">
                {tLoc(match.report, locale)}
              </p>
            ) : (
              <p className="py-6 text-center text-sm text-[#6B7280] dark:text-slate-400">
                {dict.matches.noReportYet}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
