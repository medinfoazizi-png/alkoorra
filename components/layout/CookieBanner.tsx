'use client';

import React from 'react';
import Link from 'next/link';
import { useApp } from '@/components/providers/AppProvider';

export function CookieBanner() {
  const { dict, cookieConsent, setCookieConsent } = useApp();

  if (cookieConsent !== null) return null;

  return (
    <div
      role="dialog"
      aria-label={dict.cookies.title}
      className="fixed bottom-4 inset-x-4 z-50 mx-auto max-w-4xl rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] p-4 md:p-5 shadow-xl"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-[#1A1A1A] dark:text-white">
            {dict.cookies.title}
          </h2>
          <p className="text-xs leading-relaxed text-[#6B7280] dark:text-slate-300">
            {dict.cookies.body}{' '}
            <Link
              href="/cookies"
              className="font-semibold text-[#931800] dark:text-[#ff6b4a] underline underline-offset-4"
            >
              {dict.cookies.learnMore}
            </Link>
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCookieConsent('rejected')}
            className="min-h-[40px] rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] px-4 py-2 text-xs font-semibold text-[#1A1A1A] dark:text-slate-200 hover:bg-[#F5F5F5] dark:hover:bg-[#262626] transition-colors whitespace-nowrap cursor-pointer"
          >
            {dict.actions.reject}
          </button>
          <button
            type="button"
            onClick={() => setCookieConsent('accepted')}
            className="min-h-[40px] rounded-xl bg-[#931800] px-4 py-2 text-xs font-semibold text-white hover:bg-[#b32000] transition-colors whitespace-nowrap cursor-pointer"
          >
            {dict.actions.accept}
          </button>
        </div>
      </div>
    </div>
  );
}
