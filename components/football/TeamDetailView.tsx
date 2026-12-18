'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, Star } from 'lucide-react';
import type { Match, PlayerProfile, TeamSummary } from '@/lib/types';
import { useApp } from '@/components/providers/AppProvider';
import { tLoc } from '@/lib/utils';
import { formatNumber } from '@/lib/format';
import { getTeamDisplayName } from '@/lib/data/team-translations';
import { TeamCrest } from './TeamCrest';
import { MatchCard } from './MatchCard';

export function TeamDetailView({
  team,
  squad,
  matches,
  delayed = false,
  rateLimited = false,
}: {
  team: TeamSummary;
  squad: PlayerProfile[];
  matches: Match[];
  delayed?: boolean;
  rateLimited?: boolean;
}) {
  const { locale, dict, isFavorite, toggleFavorite } = useApp();
  const fav = isFavorite(team.id);

  return (
    <div className="space-y-6">
      {(delayed || rateLimited) && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-amber-300/70 dark:border-amber-700/50 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs sm:text-sm font-semibold text-amber-800 dark:text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{rateLimited ? dict.matches.rateLimitedBody : dict.matches.dataDelayedNotice}</span>
        </div>
      )}

      {/* Team Header */}
      <section className="rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <TeamCrest team={team} size={64} />
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A1A] dark:text-white">
                {getTeamDisplayName(team, locale)}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[#6B7280] dark:text-slate-400">
                {tLoc(team.country, locale)}
                {team.founded ? ` · ${dict.teams.founded} ${formatNumber(team.founded, locale)}` : ''}
                {team.stadium ? ` · ${tLoc(team.stadium, locale)}` : ''}
                {team.coach ? ` · ${dict.teams.coach}: ${team.coach}` : ''}
              </p>
              {team.recentForm && team.recentForm.length > 0 && (
                <div className="mt-2.5 flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
                    {dict.teams.recentForm}:
                  </span>
                  <div className="flex items-center gap-1">
                    {team.recentForm.map((f, i) => (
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
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href={`/standings?league=${team.leagueSlug}`}
              className="min-h-[40px] inline-flex items-center rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] px-4 py-2 text-xs font-bold text-[#1A1A1A] dark:text-slate-200 hover:border-[#931800] transition-colors"
            >
              {dict.nav.standings}
            </Link>
            <button
              type="button"
              onClick={() => toggleFavorite(team.id)}
              className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                fav
                  ? 'bg-amber-500 text-white hover:bg-amber-600'
                  : 'bg-[#931800] text-white hover:bg-[#b32000]'
              }`}
            >
              <Star className={`h-4 w-4 ${fav ? 'fill-white' : ''}`} />
              <span>{fav ? dict.actions.following : dict.actions.follow}</span>
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent & Upcoming Matches */}
        <section className="overflow-hidden rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] shadow-xs">
          <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#161616]">
            <h2 className="text-sm font-bold text-[#1A1A1A] dark:text-white">
              {dict.teams.recentMatches}
            </h2>
          </div>
          <div className="p-3 space-y-2.5">
            {matches.length === 0 ? (
              <p className="p-6 text-center text-sm text-[#6B7280] dark:text-slate-400">
                {dict.matches.noMatches}
              </p>
            ) : (
              matches.map((m) => <MatchCard key={m.id} match={m} />)
            )}
          </div>
        </section>

        {/* Squad */}
        <section className="overflow-hidden rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] shadow-xs">
          <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#161616]">
            <h2 className="text-sm font-bold text-[#1A1A1A] dark:text-white">
              {dict.teams.squad}
            </h2>
          </div>
          <div className="divide-y divide-[#F5F5F5] dark:divide-[#262626]">
            {squad.length === 0 ? (
              <p className="p-6 text-center text-sm text-[#6B7280] dark:text-slate-400">
                {dict.matches.noEventsYet}
              </p>
            ) : (
              squad.map((p) => (
                <Link
                  key={p.id}
                  href={`/players/${p.id}`}
                  className="flex items-center justify-between px-4 py-3 hover:bg-[#F5F5F5]/60 dark:hover:bg-[#242424] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono-nums w-7 text-xs font-bold text-[#931800] dark:text-[#ff6b4a]">
                      {p.number > 0 ? `#${formatNumber(p.number, locale)}` : '—'}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#1A1A1A] dark:text-slate-100">
                        {tLoc(p.name, locale)}
                      </p>
                      <p className="text-xs text-[#6B7280] dark:text-slate-400">
                        {[dict.teams.position[p.position], tLoc(p.nationality, locale) || null]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>
                  <div className="font-mono-nums text-xs text-[#6B7280] dark:text-slate-300">
                    {p.stats.appearances !== null || p.stats.goals !== null || p.stats.assists !== null
                      ? `${p.stats.goals === null ? '—' : formatNumber(p.stats.goals, locale)}G · ${p.stats.assists === null ? '—' : formatNumber(p.stats.assists, locale)}A`
                      : p.age > 0
                        ? `${dict.players.age}: ${formatNumber(p.age, locale)}`
                        : '—'}
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
