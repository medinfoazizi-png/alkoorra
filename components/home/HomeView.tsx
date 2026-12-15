'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Article, LeagueInfo, Match } from '@/lib/types';
import { useApp } from '@/components/providers/AppProvider';
import { tLoc } from '@/lib/utils';
import { formatDate } from '@/lib/format';
import { LiveScoreBoard } from '@/components/football/LiveScoreBoard';
import { AdSlot } from '@/components/ads/AdSlot';

export function HomeView({
  initialDate,
  initialMatches,
  initialDelayed = false,
  initialUnavailable = false,
  initialError = null,
  leagues,
  articles,
}: {
  initialDate: string;
  initialMatches: Match[];
  initialDelayed?: boolean;
  initialUnavailable?: boolean;
  initialError?: string | null;
  leagues: LeagueInfo[];
  articles: Article[];
}) {
  const { locale, dir, dict } = useApp();
  const ArrowIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  return (
    <div className="space-y-6">
      <AdSlot variant="header" />

      {/* Editorial Matchday Header */}
      <section className="rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] p-5 sm:p-7 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1A1A1A] dark:text-white text-balance">
              {dict.matches.heading}
            </h1>
            <p className="text-sm leading-relaxed text-[#6B7280] dark:text-slate-400">
              {dict.matches.subheading}
            </p>
          </div>
          <Link
            href="/standings"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#931800] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#b32000] transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            <span>{dict.nav.standings}</span>
            <ArrowIcon className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 min-w-0">
          <LiveScoreBoard
            initialDate={initialDate}
            initialMatches={initialMatches}
            initialDelayed={initialDelayed}
            initialUnavailable={initialUnavailable}
            initialError={initialError}
            leagues={leagues}
          />
        </div>

        <aside className="lg:col-span-4 space-y-6">
          <AdSlot variant="sidebar" />

          {/* News Highlights */}
          <section className="rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] overflow-hidden shadow-xs">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#161616]">
              <h2 className="text-sm font-bold text-[#1A1A1A] dark:text-white">
                {dict.nav.news}
              </h2>
              <Link
                href="/news"
                className="text-xs font-bold text-[#931800] dark:text-[#ff6b4a] hover:underline"
              >
                {dict.actions.viewAll}
              </Link>
            </div>
            <div className="divide-y divide-[#F5F5F5] dark:divide-[#262626]">
              {articles.slice(0, 3).map((article) => (
                <Link
                  key={article.slug}
                  href={`/news/${article.slug}`}
                  className="flex items-start gap-3 p-4 hover:bg-[#F5F5F5]/60 dark:hover:bg-[#242424] transition-colors"
                >
                  <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-[#262626]">
                    <Image
                      src={article.image}
                      alt={tLoc(article.title, locale)}
                      fill
                      sizes="80px"
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                      {tLoc(article.categoryLabel, locale)} ·{' '}
                      {formatDate(article.publishedAt, locale)}
                    </p>
                    <h3 className="text-xs sm:text-sm font-bold text-[#1A1A1A] dark:text-slate-100 line-clamp-2">
                      {tLoc(article.title, locale)}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* Popular Leagues Quick Access */}
          <section className="rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] overflow-hidden shadow-xs">
            <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#161616]">
              <h2 className="text-sm font-bold text-[#1A1A1A] dark:text-white">
                {dict.nav.standings}
              </h2>
            </div>
            <div className="divide-y divide-[#F5F5F5] dark:divide-[#262626]">
              {leagues.slice(0, 7).map((league) => (
                <Link
                  key={league.slug}
                  href={`/standings?league=${league.slug}`}
                  prefetch={false}
                  className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-[#F5F5F5]/60 dark:hover:bg-[#242424] transition-colors"
                >
                  <span className="font-semibold text-[#1A1A1A] dark:text-slate-200">
                    {tLoc(league.name, locale)}
                  </span>
                  <span className="text-xs text-[#6B7280] dark:text-slate-400">
                    {tLoc(league.country, locale)}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </aside>
      </div>

      <AdSlot variant="footer" />
    </div>
  );
}
