'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ChevronLeft, ChevronRight, RefreshCw, Star, Trophy } from 'lucide-react';
import type { CompetitionSlug, LeagueInfo, Match } from '@/lib/types';
import { FOOTBALL_CONFIG } from '@/lib/config/football';
import { useApp } from '@/components/providers/AppProvider';
import { tLoc } from '@/lib/utils';
import {
  compareByMoroccoKickoff,
  getMoroccoDateString,
  isMatchInLiveWindow,
} from '@/lib/time';
import { formatNumber } from '@/lib/format';
import { DateNavBar } from './DateNavBar';
import { MatchCard } from './MatchCard';

type FilterTab = 'all' | 'live' | 'favorites';

function MatchListSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading matches">
      {[1, 2].map((group) => (
        <div key={group} className="space-y-2.5">
          <div className="h-9 w-48 rounded-xl bg-slate-200 dark:bg-[#242424] animate-pulse" />
          {[1, 2].map((card) => (
            <div
              key={card}
              className="h-24 w-full rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] p-4 animate-pulse"
            >
              <div className="flex items-center justify-between h-full gap-4">
                <div className="h-4 w-28 rounded bg-slate-200 dark:bg-[#2A2A2A]" />
                <div className="h-7 w-16 rounded bg-slate-200 dark:bg-[#2A2A2A]" />
                <div className="h-4 w-28 rounded bg-slate-200 dark:bg-[#2A2A2A]" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function LiveScoreBoard({
  initialDate,
  initialMatches,
  initialDelayed = false,
  initialUnavailable = false,
  initialError = null,
  leagues,
}: {
  initialDate: string;
  initialMatches: Match[];
  initialDelayed?: boolean;
  initialUnavailable?: boolean;
  initialError?: string | null;
  leagues: LeagueInfo[];
}) {
  const { locale, dir, dict, favorites } = useApp();
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [matches, setMatches] = useState<Match[]>(initialMatches);
  const [delayed, setDelayed] = useState(initialDelayed);
  const [unavailable, setUnavailable] = useState(initialUnavailable);
  const [apiError, setApiError] = useState<string | null>(initialError);
  const [pollingPaused, setPollingPaused] = useState(false);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [selectedLeague, setSelectedLeague] = useState<'all' | CompetitionSlug>('all');
  const [isLoading, setIsLoading] = useState(false);

  const fetchFixtures = useCallback(async (date: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/fixtures?date=${encodeURIComponent(date)}`);
      if (!res.ok) {
        setDelayed(true);
        setApiError(`HTTP ${res.status}`);
        return;
      }
      const json = (await res.json()) as {
        matches?: Match[];
        delayed?: boolean;
        unavailable?: boolean;
        error?: string;
        remainingQuota?: number | null;
      };
      if (Array.isArray(json.matches)) {
        setMatches(json.matches);
      }
      setDelayed(Boolean(json.delayed));
      setUnavailable(Boolean(json.unavailable));
      setApiError(json.error ?? null);
      if (
        typeof json.remainingQuota === 'number' &&
        json.remainingQuota < FOOTBALL_CONFIG.RATE_LIMIT.MIN_REMAINING_FOR_LIVE_POLL
      ) {
        setPollingPaused(true);
      }
    } catch {
      setDelayed(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const pollLiveMatches = useCallback(async () => {
    try {
      const res = await fetch('/api/live');
      if (!res.ok) {
        setDelayed(true);
        return;
      }
      const json = (await res.json()) as {
        matches?: Match[];
        delayed?: boolean;
        unavailable?: boolean;
        pollingPaused?: boolean;
        error?: string;
      };

      if (json.pollingPaused) {
        setPollingPaused(true);
      }
      setDelayed(Boolean(json.delayed));
      setUnavailable(Boolean(json.unavailable));
      if (json.error) {
        setApiError(json.error);
      } else if (!json.delayed && !json.unavailable) {
        setApiError(null);
      }

      if (Array.isArray(json.matches) && json.matches.length > 0) {
        const liveById = new Map(json.matches.map((m) => [m.id, m]));
        setMatches((prev) =>
          prev
            .map((m) => liveById.get(m.id) ?? m)
            .sort(compareByMoroccoKickoff)
        );
      }
    } catch {
      setDelayed(true);
    }
  }, []);

  const handleDateChange = (nextDate: string) => {
    setSelectedDate(nextDate);
    fetchFixtures(nextDate);
  };

  // Smart live polling every 5 minutes ONLY when viewing Morocco today, a match is in its live window, and quota allows
  useEffect(() => {
    const isViewingToday = selectedDate === getMoroccoDateString();
    const hasLiveWindowMatch = matches.some((m) => isMatchInLiveWindow(m));
    if (!isViewingToday || !hasLiveWindowMatch || pollingPaused) return;
    const intervalId = window.setInterval(() => {
      pollLiveMatches();
    }, FOOTBALL_CONFIG.CACHE_TTL.LIVE_MS);
    return () => window.clearInterval(intervalId);
  }, [selectedDate, matches, pollingPaused, pollLiveMatches]);

  const liveCount = useMemo(
    () => matches.filter((m) => m.status === 'LIVE').length,
    [matches]
  );

  const favoriteMatches = useMemo(
    () =>
      matches
        .filter(
          (m) => favorites.includes(m.homeTeam.id) || favorites.includes(m.awayTeam.id)
        )
        .sort(compareByMoroccoKickoff),
    [matches, favorites]
  );

  const filteredMatches = useMemo(() => {
    let base = matches;
    if (filter === 'live') base = base.filter((m) => m.status === 'LIVE');
    if (filter === 'favorites') base = favoriteMatches;
    if (selectedLeague !== 'all') {
      base = base.filter((m) => m.leagueSlug === selectedLeague);
    }
    return base;
  }, [matches, filter, favoriteMatches, selectedLeague]);

  const groupedByLeague = useMemo(() => {
    const map = new Map<string, { league: LeagueInfo; items: Match[] }>();
    for (const l of leagues) {
      map.set(l.slug, { league: l, items: [] });
    }
    for (const m of filteredMatches) {
      const bucket = map.get(m.leagueSlug);
      if (bucket) {
        bucket.items.push(m);
      }
    }
    return Array.from(map.values())
      .filter((g) => g.items.length > 0)
      .map((g) => ({
        ...g,
        items: [...g.items].sort(compareByMoroccoKickoff),
      }));
  }, [leagues, filteredMatches]);

  const ArrowIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;
  const leagueMap = useMemo(
    () => new Map(leagues.map((l) => [l.slug, l])),
    [leagues]
  );

  return (
    <section id="matches" className="space-y-4">
      <DateNavBar
        selectedDate={selectedDate}
        initialToday={initialDate}
        onSelectDate={handleDateChange}
      />

      {/* Competition Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedLeague('all')}
          className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
            selectedLeague === 'all'
              ? 'border-[#931800] bg-[#931800] text-white'
              : 'border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] text-[#1A1A1A] dark:text-slate-200 hover:border-[#931800]'
          }`}
        >
          {dict.matches.allLeagues}
        </button>

        {leagues.map((l) => {
          const active = selectedLeague === l.slug;
          return (
            <button
              key={l.slug}
              type="button"
              onClick={() => setSelectedLeague(l.slug)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? 'border-[#931800] bg-[#931800] text-white'
                  : 'border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] text-[#1A1A1A] dark:text-slate-200 hover:border-[#931800]'
              }`}
            >
              {tLoc(l.name, locale)}
            </button>
          );
        })}
      </div>

      {/* Status Filter Bar + Smart 5m Auto Refresh Info */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl bg-white dark:bg-[#1C1C1C] p-1 border border-[#E5E7EB] dark:border-[#2E2E2E]">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              filter === 'all'
                ? 'bg-[#931800] text-white'
                : 'text-[#6B7280] dark:text-slate-300 hover:text-[#1A1A1A] dark:hover:text-white'
            }`}
          >
            {dict.matches.all} ({formatNumber(matches.length, locale)})
          </button>

          <button
            type="button"
            onClick={() => setFilter('live')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
              filter === 'live'
                ? 'bg-[#931800] text-white'
                : 'text-[#6B7280] dark:text-slate-300 hover:text-[#931800] dark:hover:text-white'
            }`}
          >
            {liveCount > 0 && (
              <span
                className={`h-2 w-2 rounded-full animate-pulse ${
                  filter === 'live' ? 'bg-white' : 'bg-red-600'
                }`}
              />
            )}
            <span>{dict.matches.liveOnly} ({formatNumber(liveCount, locale)})</span>
          </button>

          <button
            type="button"
            onClick={() => setFilter('favorites')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
              filter === 'favorites'
                ? 'bg-[#931800] text-white'
                : 'text-[#6B7280] dark:text-slate-300 hover:text-[#931800] dark:hover:text-white'
            }`}
          >
            <Star className="h-3.5 w-3.5" />
            <span>{dict.matches.favorites} ({formatNumber(favoriteMatches.length, locale)})</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#6B7280] dark:text-slate-400">
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin text-[#931800]' : ''}`} />
          <span>{dict.matches.autoRefreshNote}</span>
        </div>
      </div>

      {/* Delayed / Unavailable / API Error Notice Banner */}
      {(delayed || unavailable || apiError || pollingPaused) && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold">
              {pollingPaused
                ? dict.matches.pollingPausedNote
                : unavailable
                  ? dict.matches.unavailableNotice
                  : dict.matches.dataDelayedNotice}
            </p>
            {apiError && (
              <p className="text-[11px] opacity-85">{apiError}</p>
            )}
          </div>
        </div>
      )}

      {/* Skeleton Loader */}
      {isLoading ? (
        <MatchListSkeleton />
      ) : (
        <>
          {/* Pinned Followed Teams Section */}
          {filter === 'all' && selectedLeague === 'all' && favoriteMatches.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#931800]/10 dark:bg-[#931800]/20">
                <div className="flex items-center gap-2 text-sm font-bold text-[#931800] dark:text-[#ff6b4a]">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                  <span>{dict.matches.followedSection}</span>
                </div>
              </div>
              <div className="space-y-2.5">
                {favoriteMatches.map((m) => (
                  <MatchCard
                    key={`fav-${m.id}`}
                    match={m}
                    league={leagueMap.get(m.leagueSlug)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Matches Grouped by Competition */}
          {groupedByLeague.length === 0 ? (
            <div className="rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] p-8 text-center space-y-2 shadow-xs">
              <p className="text-sm font-bold text-[#1A1A1A] dark:text-white">
                {unavailable ? dict.matches.unavailableNotice : dict.matches.noMatches}
              </p>
              {filter === 'favorites' && !unavailable && (
                <p className="text-xs text-[#6B7280] dark:text-slate-400">
                  {dict.matches.noFavoritesHint}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {groupedByLeague.map(({ league, items }) => (
                <div key={league.slug} className="space-y-2.5">
                  <div className="flex items-center justify-between rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] px-4 py-2.5 shadow-xs">
                    <Link
                      href={`/standings?league=${league.slug}`}
                      prefetch={false}
                      className="flex items-center gap-2.5 text-sm font-extrabold text-[#1A1A1A] dark:text-white hover:text-[#931800] dark:hover:text-[#ff6b4a] transition-colors"
                    >
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded-lg text-white shrink-0"
                        style={{ backgroundColor: league.accentColor }}
                      >
                        <Trophy className="h-3.5 w-3.5" />
                      </span>
                      <span>{tLoc(league.name, locale)}</span>
                      <span className="text-xs font-normal text-[#6B7280] dark:text-slate-400">
                        · {tLoc(league.country, locale)}
                      </span>
                    </Link>

                    <Link
                      href={`/standings?league=${league.slug}`}
                      prefetch={false}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#931800] dark:text-[#ff6b4a] hover:underline whitespace-nowrap"
                    >
                      <span>{dict.nav.standings}</span>
                      <ArrowIcon className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="space-y-2.5">
                    {items.map((match) => (
                      <MatchCard key={match.id} match={match} league={league} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
