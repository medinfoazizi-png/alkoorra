'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import type { Match, PlayerProfile, TeamSummary } from '@/lib/types';
import { useApp } from '@/components/providers/AppProvider';
import { tLoc } from '@/lib/utils';
import { formatNumber } from '@/lib/format';
import { getTeamDisplayName } from '@/lib/data/team-translations';
import { TeamCrest } from './TeamCrest';
import { MatchCard } from './MatchCard';

export function PlayerDetailView({
  player,
  team,
  recentMatches,
  delayed = false,
  rateLimited = false,
}: {
  player: PlayerProfile;
  team: TeamSummary | null;
  recentMatches: Match[];
  delayed?: boolean;
  rateLimited?: boolean;
}) {
  const { locale, dict } = useApp();

  const statItems = [
    { label: dict.players.appearances, value: player.stats.appearances },
    { label: dict.players.goals, value: player.stats.goals },
    { label: dict.players.assists, value: player.stats.assists },
    { label: dict.players.yellowCards, value: player.stats.yellowCards },
    { label: dict.players.minutes, value: player.stats.minutesPlayed },
  ];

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

      <section className="rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] p-6 space-y-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-[#931800] text-2xl font-extrabold text-white font-mono-nums shrink-0">
              {player.number > 0 ? formatNumber(player.number, locale) : '—'}
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A1A] dark:text-white">
                {tLoc(player.name, locale)}
              </h1>
              <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
                {[
                  dict.teams.position[player.position],
                  tLoc(player.nationality, locale) || null,
                  player.age > 0 ? `${dict.players.age}: ${formatNumber(player.age, locale)}` : null,
                  player.heightCm > 0
                    ? `${dict.players.height}: ${formatNumber(player.heightCm, locale)} ${
                        locale === 'ar' ? 'سم' : 'cm'
                      }`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          </div>

          {team && (
            <Link
              href={`/teams/${team.id}`}
              className="inline-flex items-center gap-2.5 rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] px-4 py-2.5 text-sm font-bold text-[#1A1A1A] dark:text-slate-100 hover:border-[#931800] transition-colors self-start"
            >
              <TeamCrest team={team} size={24} />
              <span>{getTeamDisplayName(team, locale)}</span>
            </Link>
          )}
        </div>

        <p className="text-sm leading-relaxed text-[#6B7280] dark:text-slate-300 max-w-3xl">
          {tLoc(player.bio, locale)}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
          {statItems.map((s) => (
            <div
              key={s.label}
              className="rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#121212] p-3.5"
            >
              <p className="text-xs text-[#6B7280] dark:text-slate-400">{s.label}</p>
              <p className="mt-1 font-mono-nums text-2xl font-extrabold text-[#931800] dark:text-[#ff6b4a]">
                {s.value === null ? '—' : formatNumber(s.value, locale)}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] shadow-xs">
        <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#161616]">
          <h2 className="text-sm font-bold text-[#1A1A1A] dark:text-white">
            {dict.teams.recentMatches}
          </h2>
        </div>
        <div className="p-3 space-y-2.5">
          {recentMatches.length === 0 ? (
            <p className="p-6 text-center text-sm text-[#6B7280] dark:text-slate-400">
              {dict.matches.noMatches}
            </p>
          ) : (
            recentMatches.map((m) => <MatchCard key={m.id} match={m} />)
          )}
        </div>
      </section>
    </div>
  );
}
