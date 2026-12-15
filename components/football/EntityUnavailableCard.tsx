'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';

export function EntityUnavailableCard({
  rateLimited = false,
}: {
  rateLimited?: boolean;
}) {
  const { dict } = useApp();
  const router = useRouter();

  return (
    <section
      role="status"
      className="rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] p-6 sm:p-8 shadow-xs"
    >
      <div className="mx-auto max-w-lg text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-600 dark:text-amber-300">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A] dark:text-white">
          {dict.matches.rateLimitedTitle}
        </h1>
        <p className="text-sm leading-relaxed text-[#6B7280] dark:text-slate-300">
          {rateLimited
            ? dict.matches.rateLimitedBody
            : dict.matches.temporarilyUnavailableBody}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => router.refresh()}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-[#931800] px-4 py-2 text-xs font-bold text-white hover:bg-[#b32000] transition-colors cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            <span>{dict.matches.retry}</span>
          </button>
          <Link
            href="/#matches"
            className="min-h-[40px] inline-flex items-center rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] px-4 py-2 text-xs font-bold text-[#1A1A1A] dark:text-slate-200 hover:border-[#931800] transition-colors"
          >
            {dict.actions.backToMatches}
          </Link>
        </div>
      </div>
    </section>
  );
}
