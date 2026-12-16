'use client';

import React from 'react';
import Link from 'next/link';
import { Mic, Star, Tv } from 'lucide-react';
import type { LeagueInfo, Match } from '@/lib/types';
import { useApp } from '@/components/providers/AppProvider';
import { tLoc } from '@/lib/utils';
import { formatMinute, formatNumber, formatTime } from '@/lib/format';
import { getTeamDisplayName } from '@/lib/data/team-translations';
import { TeamCrest } from './TeamCrest';

export function MatchCard({
  match,
  league,
}: {
  match: Match;
  league?: LeagueInfo;
}) {
  const { locale, dir, dict, isFavorite, toggleFavorite } = useApp();
  const homeName = getTeamDisplayName(match.homeTeam, locale);
  const awayName = getTeamDisplayName(match.awayTeam, locale);

  const isLive = match.status === 'LIVE';
  const isFinished = match.status === 'FINISHED';
  const isPostponed = match.status === 'POSTPONED';
  const postponedLabel =
    match.statusCode === 'CANC' || match.statusCode === 'ABD'
      ? dict.matches.cancelled
      : match.statusCode === 'SUSP' || match.statusCode === 'INT'
        ? dict.matches.suspended
        : dict.matches.postponed;
  const homeFav = isFavorite(match.homeTeam.id);
  const awayFav = isFavorite(match.awayTeam.id);
  const anyFav = homeFav || awayFav;

  const moroccoKickoff = formatTime(match.kickoffIso || match.kickoffTime, locale);
  const hasScore = match.homeScore !== null && match.awayScore !== null;

  const handleQuickFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (anyFav) {
      if (homeFav) toggleFavorite(match.homeTeam.id);
      if (awayFav) toggleFavorite(match.awayTeam.id);
    } else {
      toggleFavorite(match.homeTeam.id);
    }
  };

  return (
    <div
      dir={dir}
      className={`group rounded-xl border bg-white dark:bg-[#1C1C1C] shadow-xs transition-all hover:shadow-md hover:border-[#931800]/50 ${
        isLive
          ? 'border-[#E5E7EB] dark:border-[#2E2E2E] border-s-4 border-s-[#931800]'
          : 'border-[#E5E7EB] dark:border-[#2E2E2E]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-5 py-3.5">
        {/* Main 3-Column Matchup Link: [Home Team + Home Score] - [Away Score + Away Team] */}
        <Link
          href={`/matches/${match.id}`}
          prefetch={false}
          className="flex-1 min-w-0 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4"
        >
          {/* Home Block (Right in RTL, Left in LTR) */}
          <div className="flex items-center justify-end gap-2 sm:gap-2.5 min-w-0">
            <span
              className={`min-w-0 flex-1 text-xs sm:text-sm font-bold leading-snug line-clamp-2 break-words text-end ${
                homeFav
                  ? 'text-[#931800] dark:text-[#ff6b4a]'
                  : 'text-[#1A1A1A] dark:text-slate-100'
              }`}
            >
              <bdi>{homeName}</bdi>
            </span>
            <TeamCrest team={match.homeTeam} size={30} />
            {hasScore && (
              <span
                className={`font-mono-nums text-lg sm:text-xl font-extrabold tracking-tight shrink-0 ${
                  isLive
                    ? 'text-[#931800] dark:text-[#ff6b4a]'
                    : 'text-[#1A1A1A] dark:text-white'
                }`}
              >
                {formatNumber(match.homeScore!, locale)}
              </span>
            )}
          </div>

          {/* Center Status Badge, Dash Separator or Kickoff Time */}
          <div className="flex flex-col items-center justify-center min-w-[54px] sm:min-w-[74px] gap-0.5 shrink-0">
            {isLive ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#931800] dark:text-[#ff6b4a]">
                <span className="h-2 w-2 rounded-full bg-red-600 animate-pulse shrink-0" />
                <span>{dict.matches.liveBadge}</span>
                {match.minute != null && (
                  <bdi className="font-mono-nums">{formatMinute(match.minute, locale)}</bdi>
                )}
              </span>
            ) : isFinished ? (
              <span className="text-[11px] font-bold text-[#374151] dark:text-slate-400">
                {dict.matches.finished}
              </span>
            ) : isPostponed ? (
              <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                {postponedLabel}
              </span>
            ) : (
              <span className="text-[11px] font-semibold text-[#6B7280] dark:text-slate-400">
                {dict.matches.upcoming}
              </span>
            )}

            {hasScore ? (
              <>
                <span
                  aria-hidden="true"
                  className={`font-mono-nums text-base sm:text-lg font-extrabold leading-none ${
                    isLive
                      ? 'text-[#931800] dark:text-[#ff6b4a]'
                      : 'text-[#6B7280] dark:text-slate-400'
                  }`}
                >
                  -
                </span>
                <span className="font-mono-nums text-[10px] text-[#6B7280] dark:text-slate-400">
                  <bdi>{moroccoKickoff}</bdi>
                </span>
              </>
            ) : (
              <span className="font-mono-nums text-sm sm:text-base font-extrabold tracking-tight text-[#1A1A1A] dark:text-white">
                <bdi>{moroccoKickoff}</bdi>
              </span>
            )}
          </div>

          {/* Away Block (Left in RTL, Right in LTR) */}
          <div className="flex items-center justify-start gap-2 sm:gap-2.5 min-w-0">
            {hasScore && (
              <span
                className={`font-mono-nums text-lg sm:text-xl font-extrabold tracking-tight shrink-0 ${
                  isLive
                    ? 'text-[#931800] dark:text-[#ff6b4a]'
                    : 'text-[#1A1A1A] dark:text-white'
                }`}
              >
                {formatNumber(match.awayScore!, locale)}
              </span>
            )}
            <TeamCrest team={match.awayTeam} size={30} />
            <span
              className={`min-w-0 flex-1 text-xs sm:text-sm font-bold leading-snug line-clamp-2 break-words text-start ${
                awayFav
                  ? 'text-[#931800] dark:text-[#ff6b4a]'
                  : 'text-[#1A1A1A] dark:text-slate-100'
              }`}
            >
              <bdi>{awayName}</bdi>
            </span>
          </div>
        </Link>

        {/* Favorite Star Toggle */}
        <button
          type="button"
          onClick={handleQuickFavorite}
          aria-label={anyFav ? dict.actions.following : dict.actions.follow}
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#6B7280] hover:text-amber-500 transition-colors shrink-0 cursor-pointer"
        >
          <Star className={`h-4 w-4 ${anyFav ? 'fill-amber-400 text-amber-500' : ''}`} />
        </button>
      </div>

      {/* Informational Broadcast & Competition Row (No Video Links) */}
      {(match.tvChannels?.length || match.commentator || league) && (
        <Link
          href={`/matches/${match.id}`}
          prefetch={false}
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-[#F5F5F5] dark:border-[#262626] px-4 py-2 text-[11px] text-[#6B7280] dark:text-slate-400"
        >
          {match.tvChannels && match.tvChannels.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <Tv className="h-3.5 w-3.5 text-[#931800] dark:text-[#ff6b4a] shrink-0" />
              <span>{match.tvChannels.join(' · ')}</span>
            </span>
          )}
          {match.commentator && (
            <span className="inline-flex items-center gap-1">
              <Mic className="h-3.5 w-3.5 text-[#6B7280] dark:text-slate-400 shrink-0" />
              <span>{tLoc(match.commentator, locale)}</span>
            </span>
          )}
          {league && <span>{tLoc(league.name, locale)}</span>}
        </Link>
      )}
    </div>
  );
}
