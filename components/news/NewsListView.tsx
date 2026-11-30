'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type { Article } from '@/lib/types';
import { useApp } from '@/components/providers/AppProvider';
import { tLoc } from '@/lib/utils';
import { formatDate, formatNumber } from '@/lib/format';

type CategoryFilter = 'all' | Article['category'];

export function NewsListView({ articles }: { articles: Article[] }) {
  const { locale, dict } = useApp();
  const [category, setCategory] = useState<CategoryFilter>('all');

  const categories: { key: CategoryFilter; label: string }[] = [
    { key: 'all', label: dict.news.allCategories },
    { key: 'botola', label: locale === 'ar' ? 'البطولة الاحترافية' : 'Botola Pro' },
    { key: 'africa', label: locale === 'ar' ? 'أفريقيا' : locale === 'fr' ? 'Afrique' : 'Africa' },
    { key: 'europe', label: locale === 'ar' ? 'أوروبا' : locale === 'fr' ? 'Europe' : 'Europe' },
    { key: 'tactics', label: locale === 'ar' ? 'تحليل تكتيكي' : locale === 'fr' ? 'Tactique' : 'Tactics' },
  ];

  const filtered = useMemo(() => {
    if (category === 'all') return articles;
    return articles.filter((a) => a.category === category);
  }, [articles, category]);

  const lead = filtered[0];
  const rest = filtered.slice(1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A1A] dark:text-white text-balance">
          {dict.news.title}
        </h1>
        <p className="mt-1 text-sm text-[#6B7280] dark:text-neutral-400">
          {dict.news.subtitle}
        </p>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {categories.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setCategory(c.key)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
              category === c.key
                ? 'border-[#931800] bg-[#931800] text-white'
                : 'border-[#E5E7EB] dark:border-neutral-800 bg-white dark:bg-[#1C1C1C] text-[#1A1A1A] dark:text-neutral-300 hover:border-[#931800]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {lead && (
        <Link
          href={`/news/${lead.slug}`}
          className="group grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-xl border border-[#E5E7EB] dark:border-neutral-800 bg-white dark:bg-[#1C1C1C] shadow-sm hover:border-[#931800] transition-colors"
        >
          <div className="relative lg:col-span-7 aspect-video lg:aspect-auto lg:min-h-[320px] bg-[#F5F5F5] dark:bg-neutral-900">
            <Image
              src={lead.image}
              alt={tLoc(lead.title, locale)}
              fill
              sizes="(max-width: 1024px) 100vw, 60vw"
              referrerPolicy="no-referrer"
              className="object-cover"
            />
          </div>
          <div className="lg:col-span-5 p-6 flex flex-col justify-center space-y-3">
            <p className="text-xs font-semibold text-[#931800] dark:text-red-400">
              {tLoc(lead.categoryLabel, locale)} · {formatDate(lead.publishedAt, locale)} ·{' '}
              {formatNumber(lead.readMinutes, locale)} {dict.news.minRead}
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A] dark:text-white group-hover:text-[#931800] dark:group-hover:text-red-400 transition-colors text-balance">
              {tLoc(lead.title, locale)}
            </h2>
            <p className="text-sm leading-relaxed text-[#6B7280] dark:text-neutral-300">
              {tLoc(lead.excerpt, locale)}
            </p>
            <p className="text-xs text-[#6B7280] dark:text-neutral-400 pt-2">
              {dict.news.by} {lead.author}
            </p>
          </div>
        </Link>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {rest.map((article) => (
          <Link
            key={article.slug}
            href={`/news/${article.slug}`}
            className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E7EB] dark:border-neutral-800 bg-white dark:bg-[#1C1C1C] shadow-sm hover:border-[#931800] transition-colors"
          >
            <div className="relative aspect-4/3 bg-[#F5F5F5] dark:bg-neutral-900">
              <Image
                src={article.image}
                alt={tLoc(article.title, locale)}
                fill
                sizes="(max-width: 768px) 100vw, 33vw"
                referrerPolicy="no-referrer"
                className="object-cover"
              />
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#6B7280] dark:text-neutral-400">
                  {tLoc(article.categoryLabel, locale)} · {formatDate(article.publishedAt, locale)} ·{' '}
                  {formatNumber(article.readMinutes, locale)} {dict.news.minRead}
                </p>
                <h3 className="text-base font-bold text-[#1A1A1A] dark:text-white group-hover:text-[#931800] dark:group-hover:text-red-400 transition-colors">
                  {tLoc(article.title, locale)}
                </h3>
                <p className="text-sm text-[#6B7280] dark:text-neutral-300 line-clamp-2">
                  {tLoc(article.excerpt, locale)}
                </p>
              </div>
              <p className="text-xs text-[#6B7280] dark:text-neutral-400">
                {dict.news.by} {article.author}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
