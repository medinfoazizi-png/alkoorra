'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, X } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import type { SearchResults } from '@/lib/types';
import { tLoc } from '@/lib/utils';
import { formatNumber } from '@/lib/format';
import { getTeamDisplayName } from '@/lib/data/team-translations';
import { TeamCrest } from './TeamCrest';

export function SearchModal() {
  const { isSearchOpen, setIsSearchOpen, dict, locale } = useApp();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults>({
    leagues: [],
    teams: [],
    players: [],
    articles: [],
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(!isSearchOpen);
      } else if (e.key === 'Escape' && isSearchOpen) {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSearchOpen, setIsSearchOpen]);

  useEffect(() => {
    if (!isSearchOpen) return;
    const trimmed = query.trim();
    if (!trimmed) return;

    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = (await res.json()) as SearchResults;
          setResults(data);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => window.clearTimeout(timer);
  }, [query, isSearchOpen]);

  if (!isSearchOpen) return null;

  const hasAnyResults =
    results.leagues.length > 0 ||
    results.teams.length > 0 ||
    results.players.length > 0 ||
    results.articles.length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={dict.search.title}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-16 sm:pt-24 backdrop-blur-xs"
      onClick={() => setIsSearchOpen(false)}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#E5E7EB] dark:border-[#2E2E2E] px-4 py-3">
          <Search className="h-5 w-5 text-[#931800] dark:text-[#ff6b4a] shrink-0" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => {
              const nextVal = e.target.value;
              setQuery(nextVal);
              if (!nextVal.trim()) {
                setResults({ leagues: [], teams: [], players: [], articles: [] });
              }
            }}
            placeholder={dict.actions.searchPlaceholder}
            className="flex-1 bg-transparent text-sm sm:text-base text-[#1A1A1A] dark:text-slate-100 placeholder:text-[#6B7280] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setIsSearchOpen(false)}
            aria-label={dict.actions.close}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#6B7280] hover:bg-[#F5F5F5] dark:hover:bg-[#262626] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {!query.trim() && (
            <p className="py-6 text-center text-sm text-[#6B7280] dark:text-slate-400">
              {dict.search.emptyPrompt}
            </p>
          )}

          {query.trim() && !loading && !hasAnyResults && (
            <p className="py-6 text-center text-sm text-[#6B7280] dark:text-slate-400">
              {dict.search.noResults}
            </p>
          )}

          {results.teams.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-[#6B7280] dark:text-slate-400">
                {dict.search.teams}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {results.teams.map((team) => (
                  <Link
                    key={team.id}
                    href={`/teams/${team.id}`}
                    onClick={() => setIsSearchOpen(false)}
                    className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] px-3 py-2.5 hover:border-[#931800] transition-colors"
                  >
                    <TeamCrest team={team} size={28} />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1A1A1A] dark:text-slate-100 leading-snug line-clamp-2 break-words">
                        <bdi>{getTeamDisplayName(team, locale)}</bdi>
                      </p>
                      <p className="text-xs text-[#6B7280] dark:text-slate-400">
                        {tLoc(team.country, locale)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {results.leagues.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-[#6B7280] dark:text-slate-400">
                {dict.search.leagues}
              </h3>
              <div className="space-y-1.5">
                {results.leagues.map((league) => (
                  <Link
                    key={league.slug}
                    href={`/standings?league=${league.slug}`}
                    onClick={() => setIsSearchOpen(false)}
                    className="flex items-center justify-between rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] px-3 py-2.5 hover:border-[#931800] transition-colors"
                  >
                    <span className="text-sm font-bold text-[#1A1A1A] dark:text-slate-100">
                      {tLoc(league.name, locale)}
                    </span>
                    <span className="text-xs text-[#6B7280] dark:text-slate-400">
                      {tLoc(league.country, locale)}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {results.players.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-[#6B7280] dark:text-slate-400">
                {dict.search.players}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {results.players.map((player) => (
                  <Link
                    key={player.id}
                    href={`/players/${player.id}`}
                    onClick={() => setIsSearchOpen(false)}
                    className="flex items-center justify-between rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] px-3 py-2.5 hover:border-[#931800] transition-colors"
                  >
                    <span className="text-sm font-bold text-[#1A1A1A] dark:text-slate-100">
                      {tLoc(player.name, locale)}
                    </span>
                    <span className="text-xs text-[#6B7280] dark:text-slate-400">
                      {player.number > 0
                        ? `${dict.teams.position[player.position]} · #${formatNumber(player.number, locale)}`
                        : dict.teams.position[player.position]}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {results.articles.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-[#6B7280] dark:text-slate-400">
                {dict.search.articles}
              </h3>
              <div className="space-y-1.5">
                {results.articles.map((article) => (
                  <Link
                    key={article.slug}
                    href={`/news/${article.slug}`}
                    onClick={() => setIsSearchOpen(false)}
                    className="block rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] px-3 py-2.5 hover:border-[#931800] transition-colors"
                  >
                    <p className="text-sm font-bold text-[#1A1A1A] dark:text-slate-100">
                      {tLoc(article.title, locale)}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
