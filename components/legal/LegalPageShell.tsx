'use client';

import React from 'react';
import type { Locale, LocalizedString } from '@/lib/types';
import { useApp } from '@/components/providers/AppProvider';
import { tLoc } from '@/lib/utils';
import { formatDate } from '@/lib/format';

export interface LegalSection {
  heading: LocalizedString;
  paragraphs: LocalizedString[];
}

export function LegalPageShell({
  title,
  updatedAt,
  sections,
  children,
}: {
  title: LocalizedString;
  updatedAt: string;
  sections: LegalSection[];
  children?: React.ReactNode;
}) {
  const { locale } = useApp();

  const formattedUpdated = formatDate(updatedAt, locale, {
    includeYear: true,
    weekday: false,
  });

  const updatedLabel: Record<Locale, string> = {
    ar: `آخر تحديث: ${formattedUpdated}`,
    fr: `Dernière mise à jour : ${formattedUpdated}`,
    en: `Last updated: ${formattedUpdated}`,
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="rounded-xl border border-[#E5E7EB] dark:border-neutral-800 bg-white dark:bg-[#1C1C1C] p-6 sm:p-8 shadow-sm space-y-2">
        <p className="text-xs font-medium text-[#931800] dark:text-red-400">
          alkoorra.com · {updatedLabel[locale]}
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A1A] dark:text-white">
          {tLoc(title, locale)}
        </h1>
      </header>

      <div className="rounded-xl border border-[#E5E7EB] dark:border-neutral-800 bg-white dark:bg-[#1C1C1C] p-6 sm:p-8 shadow-sm space-y-6">
        {sections.map((section, idx) => (
          <section key={idx} className="space-y-2.5">
            <h2 className="text-lg font-bold text-[#1A1A1A] dark:text-neutral-100">
              {tLoc(section.heading, locale)}
            </h2>
            {section.paragraphs.map((p, pIdx) => (
              <p
                key={pIdx}
                className="text-sm sm:text-base leading-relaxed text-[#6B7280] dark:text-neutral-300"
              >
                {tLoc(p, locale)}
              </p>
            ))}
          </section>
        ))}
      </div>

      {children}
    </div>
  );
}
