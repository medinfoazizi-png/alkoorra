'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Markdown from 'react-markdown';
import { Check, Copy, Share2 } from 'lucide-react';
import type { Article } from '@/lib/types';
import { useApp } from '@/components/providers/AppProvider';
import { tLoc } from '@/lib/utils';
import { formatDate, formatNumber } from '@/lib/format';
import { AdSlot } from '@/components/ads/AdSlot';

export function ArticleDetailView({
  article,
  related,
  canonicalUrl,
}: {
  article: Article;
  related: Article[];
  canonicalUrl: string;
}) {
  const { locale, dict } = useApp();
  const [copied, setCopied] = useState(false);

  const title = tLoc(article.title, locale);
  const body = tLoc(article.content, locale);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href || canonicalUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const encodedUrl = encodeURIComponent(canonicalUrl);
  const encodedTitle = encodeURIComponent(title);

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-4">
        <p className="text-xs font-semibold text-[#931800] dark:text-red-400">
          {tLoc(article.categoryLabel, locale)} · {formatDate(article.publishedAt, locale, { includeYear: true })} ·{' '}
          {formatNumber(article.readMinutes, locale)} {dict.news.minRead}
        </p>

        <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight text-[#1A1A1A] dark:text-white text-balance">
          {title}
        </h1>

        <p className="text-base leading-relaxed text-[#6B7280] dark:text-neutral-300">
          {tLoc(article.excerpt, locale)}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-4 border-y border-[#E5E7EB] dark:border-neutral-800 py-3">
          <span className="text-sm font-semibold text-[#1A1A1A] dark:text-neutral-200">
            {dict.news.by} {article.author}
          </span>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs text-[#6B7280] dark:text-neutral-400">
              <Share2 className="h-3.5 w-3.5" />
              {dict.actions.share}:
            </span>
            <a
              href={`https://wa.me/?text=${encodedTitle}%20${encodedUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-[#E5E7EB] dark:border-neutral-700 bg-white dark:bg-[#1C1C1C] px-2.5 py-1 text-xs font-semibold text-[#1A1A1A] dark:text-neutral-200 hover:border-[#931800] transition-colors"
            >
              WhatsApp
            </a>
            <a
              href={`https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-[#E5E7EB] dark:border-neutral-700 bg-white dark:bg-[#1C1C1C] px-2.5 py-1 text-xs font-semibold text-[#1A1A1A] dark:text-neutral-200 hover:border-[#931800] transition-colors"
            >
              X
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] dark:border-neutral-700 bg-white dark:bg-[#1C1C1C] px-2.5 py-1 text-xs font-semibold text-[#1A1A1A] dark:text-neutral-200 hover:border-[#931800] transition-colors cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#931800] dark:text-red-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? dict.actions.copied : dict.actions.copyLink}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="relative aspect-video overflow-hidden rounded-xl border border-[#E5E7EB] dark:border-neutral-800 bg-[#F5F5F5] dark:bg-neutral-900">
        <Image
          src={article.image}
          alt={title}
          fill
          priority
          sizes="(max-width: 768px) 100vw, 768px"
          referrerPolicy="no-referrer"
          className="object-cover"
        />
      </div>

      <AdSlot variant="in-article" />

      <div className="prose prose-neutral dark:prose-invert max-w-none leading-relaxed prose-headings:text-[#1A1A1A] dark:prose-headings:text-white prose-a:text-[#931800] dark:prose-a:text-red-400">
        <Markdown>{body}</Markdown>
      </div>

      {related.length > 0 && (
        <section className="pt-8 border-t border-[#E5E7EB] dark:border-neutral-800 space-y-4">
          <h2 className="text-lg font-extrabold text-[#1A1A1A] dark:text-white">
            {dict.news.relatedArticles}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {related.map((item) => (
              <Link
                key={item.slug}
                href={`/news/${item.slug}`}
                className="rounded-xl border border-[#E5E7EB] dark:border-neutral-800 bg-white dark:bg-[#1C1C1C] p-4 shadow-sm hover:border-[#931800] transition-colors"
              >
                <p className="text-xs text-[#6B7280] dark:text-neutral-400">
                  {tLoc(item.categoryLabel, locale)} · {formatDate(item.publishedAt, locale)}
                </p>
                <h3 className="mt-1.5 text-sm font-bold text-[#1A1A1A] dark:text-neutral-100">
                  {tLoc(item.title, locale)}
                </h3>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
