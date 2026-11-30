'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { formatNumber } from '@/lib/format';

export default function NotFound() {
  const { locale, dir, dict } = useApp();
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  const heading =
    locale === 'ar'
      ? 'الصفحة غير موجودة'
      : locale === 'fr'
        ? 'Page introuvable'
        : 'Page Not Found';

  const body =
    locale === 'ar'
      ? 'عذراً، لم نتمكن من العثور على الصفحة أو المباراة المطلوبة.'
      : locale === 'fr'
        ? "Désolé, la page ou le match demandé n'existe pas."
        : 'Sorry, we could not find the requested page or match.';

  return (
    <div className="mx-auto max-w-lg rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] p-8 text-center shadow-xs space-y-4 my-8">
      <p className="font-mono-nums text-4xl font-extrabold text-[#931800] dark:text-[#ff6b4a]">
        {formatNumber(404, locale)}
      </p>
      <h1 className="text-xl font-extrabold text-[#1A1A1A] dark:text-white">
        {heading}
      </h1>
      <p className="text-sm text-[#6B7280] dark:text-slate-400">{body}</p>
      <Link
        href="/"
        className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#931800] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#b32000] transition-colors"
      >
        <BackIcon className="h-4 w-4" />
        <span>{dict.actions.backToMatches}</span>
      </Link>
    </div>
  );
}
