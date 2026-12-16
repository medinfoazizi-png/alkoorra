'use client';

import React from 'react';
import { useApp } from '@/components/providers/AppProvider';
import { MatchCard } from '@/components/football/MatchCard';
import {
  formatDate,
  formatFormation,
  formatMinute,
  formatNumber,
  formatStatValue,
  formatTime,
} from '@/lib/format';
import { translateTeamName } from '@/lib/data/team-translations';
import { getDictionary } from '@/lib/i18n/dictionaries';
import type { LeagueInfo, Locale, Match } from '@/lib/types';

const SAMPLE_LEAGUE: LeagueInfo = {
  id: 140,
  slug: 'la-liga',
  name: { ar: 'الدوري الإسباني', fr: 'La Liga', en: 'La Liga' },
  country: { ar: 'إسبانيا', fr: 'Espagne', en: 'Spain' },
  season: 2026,
  accentColor: '#dc2626',
  priority: 3,
};

const SAMPLE_MATCH_MODEL: Match = {
  id: 'test-deportivo-barca',
  leagueSlug: 'la-liga',
  leagueId: 140,
  date: '2026-11-30',
  kickoffIso: '2026-11-30T18:15:00+01:00',
  kickoffTime: '18:15',
  status: 'LIVE',
  minute: 67,
  homeTeam: {
    id: 'af-team-544',
    name: {
      ar: translateTeamName('Deportivo', 'ar'),
      fr: 'Deportivo',
      en: 'Deportivo',
    },
    shortName: 'DEP',
    primaryColor: '#0055a4',
    secondaryColor: '#ffffff',
    country: { ar: 'إسبانيا', fr: 'Espagne', en: 'Spain' },
    leagueSlug: 'la-liga',
  },
  awayTeam: {
    id: 'af-team-529',
    name: {
      ar: translateTeamName('FC Barcelona', 'ar'),
      fr: 'FC Barcelona',
      en: 'FC Barcelona',
    },
    shortName: 'FCB',
    primaryColor: '#a50044',
    secondaryColor: '#004d98',
    country: { ar: 'إسبانيا', fr: 'Espagne', en: 'Spain' },
    leagueSlug: 'la-liga',
  },
  homeScore: 5,
  awayScore: 1,
  tvChannels: ['beIN Sports 1'],
};

const LOCALES: { code: Locale; label: string; expectedSampleDigits: string }[] = [
  { code: 'ar', label: 'العربية (ar · RTL)', expectedSampleDigits: '0123456789' },
  { code: 'fr', label: 'Français (fr · LTR)', expectedSampleDigits: '0123456789' },
  { code: 'en', label: 'English (en · LTR)', expectedSampleDigits: '0123456789' },
];

export default function I18nTestPage() {
  const { locale, setLocale } = useApp();

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-[#1A1A1A] dark:text-white">
              Locale Position &amp; Latin Digit Verification
            </h1>
            <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
              Home = Deportivo (5), Away = Barcelona (1), 18:15 Morocco. Switching ar / fr / en moves each team block with its score in Latin digits.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#121212] p-1">
            {(['ar', 'fr', 'en'] as Locale[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLocale(code)}
                className={`px-3 py-1.5 text-xs font-bold uppercase rounded-lg cursor-pointer ${
                  locale === code
                    ? 'bg-[#931800] text-white'
                    : 'text-[#6B7280] dark:text-slate-400'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        <MatchCard match={SAMPLE_MATCH_MODEL} league={SAMPLE_LEAGUE} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {LOCALES.map(({ code, label, expectedSampleDigits }) => {
          const dict = getDictionary(code);
          const dir = code === 'ar' ? 'rtl' : 'ltr';
          const homeScore = formatNumber(SAMPLE_MATCH_MODEL.homeScore ?? 0, code);
          const awayScore = formatNumber(SAMPLE_MATCH_MODEL.awayScore ?? 0, code);
          const minute = formatMinute(SAMPLE_MATCH_MODEL.minute, code);
          const addedMinute = formatMinute('90+3', code);
          const kickoff = formatTime(SAMPLE_MATCH_MODEL.kickoffIso, code);
          const matchDate = formatDate(SAMPLE_MATCH_MODEL.kickoffIso, code, { includeYear: true });
          const possession = formatStatValue('62%', code);
          const formation = formatFormation('4-3-3', code);
          const rank = formatNumber(1, code);
          const points = formatNumber(34, code);

          return (
            <section
              key={code}
              dir={dir}
              lang={code}
              data-testid={`locale-card-${code}`}
              className="rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] p-5 shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#F5F5F5] dark:border-[#262626] pb-3">
                <h2 className="text-sm font-extrabold text-[#931800] dark:text-[#ff6b4a]">
                  {label}
                </h2>
                <span className="font-mono-nums text-xs text-[#6B7280] dark:text-slate-400">
                  {expectedSampleDigits}
                </span>
              </div>

              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 py-2">
                {/* Home Block: Home Team + Home Score */}
                <div className="flex items-center justify-end gap-2 min-w-0">
                  <span className="text-sm font-bold text-end text-[#1A1A1A] dark:text-white truncate">
                    <bdi>{SAMPLE_MATCH_MODEL.homeTeam.name[code]}</bdi>
                  </span>
                  <span className="font-mono-nums text-xl font-extrabold text-[#931800] dark:text-[#ff6b4a] shrink-0">
                    {homeScore}
                  </span>
                </div>

                {/* Center */}
                <div className="flex flex-col items-center gap-0.5 shrink-0">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#931800] dark:text-[#ff6b4a]">
                    <span>{dict.matches.liveBadge}</span>
                    <bdi className="font-mono-nums">{minute}</bdi>
                  </span>
                  <span className="font-mono-nums text-lg font-extrabold text-[#6B7280]">-</span>
                  <span className="text-xs text-[#6B7280] dark:text-slate-400">
                    <bdi>{kickoff}</bdi>
                  </span>
                </div>

                {/* Away Block: Away Score + Away Team */}
                <div className="flex items-center justify-start gap-2 min-w-0">
                  <span className="font-mono-nums text-xl font-extrabold text-[#931800] dark:text-[#ff6b4a] shrink-0">
                    {awayScore}
                  </span>
                  <span className="text-sm font-bold text-start text-[#1A1A1A] dark:text-white truncate">
                    <bdi>{SAMPLE_MATCH_MODEL.awayTeam.name[code]}</bdi>
                  </span>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-2 border-t border-[#F5F5F5] dark:border-[#262626] pt-3 text-xs">
                <div>
                  <dt className="text-[#6B7280] dark:text-slate-400">{dict.matches.timeline}</dt>
                  <dd className="font-bold">
                    <bdi>{addedMinute}</bdi>
                  </dd>
                </div>
                <div>
                  <dt className="text-[#6B7280] dark:text-slate-400">{dict.matches.stats}</dt>
                  <dd className="font-bold">{possession}</dd>
                </div>
                <div>
                  <dt className="text-[#6B7280] dark:text-slate-400">{dict.matches.lineups}</dt>
                  <dd className="font-bold">
                    <bdi>{formation}</bdi>
                  </dd>
                </div>
                <div>
                  <dt className="text-[#6B7280] dark:text-slate-400">
                    {dict.standings.rank} / {dict.standings.points}
                  </dt>
                  <dd className="font-bold">
                    {rank} · {points}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[#6B7280] dark:text-slate-400">{dict.dates.pickDate}</dt>
                  <dd className="font-bold">{matchDate}</dd>
                </div>
              </dl>
            </section>
          );
        })}
      </div>
    </div>
  );
}
