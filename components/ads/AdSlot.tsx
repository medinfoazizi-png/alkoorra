'use client';

import React from 'react';
import { useApp } from '@/components/providers/AppProvider';

type AdVariant = 'header' | 'sidebar' | 'in-article' | 'footer';

/**
 * Reserved Google AdSense placement component.
 * Keeps strict visual separation from editorial/match controls so slots never overlap content.
 * Replace the placeholder container with your <ins className="adsbygoogle"> tag when approved.
 */
export function AdSlot({
  variant,
  className = '',
}: {
  variant: AdVariant;
  className?: string;
}) {
  const { dict } = useApp();

  const dimensions: Record<AdVariant, string> = {
    header: 'min-h-[90px] w-full',
    footer: 'min-h-[90px] w-full',
    sidebar: 'min-h-[250px] w-full',
    'in-article': 'min-h-[160px] w-full my-6',
  };

  const slotLabel: Record<AdVariant, string> = {
    header: dict.ads.headerSlot,
    footer: dict.ads.footerSlot,
    sidebar: dict.ads.sidebarSlot,
    'in-article': dict.ads.inArticleSlot,
  };

  return (
    <aside
      aria-label={dict.ads.label}
      data-ad-slot={variant}
      className={`rounded-xl border border-dashed border-[#E5E7EB] dark:border-neutral-800 bg-white/80 dark:bg-[#1C1C1C]/70 flex flex-col items-center justify-center px-4 py-3 text-center select-none ${dimensions[variant]} ${className}`}
    >
      <span className="text-[11px] font-medium text-[#6B7280] dark:text-neutral-500">
        {dict.ads.label}
      </span>
      <span className="mt-1 text-xs text-[#6B7280] dark:text-neutral-400">
        {slotLabel[variant]}
      </span>
    </aside>
  );
}
