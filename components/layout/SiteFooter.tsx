'use client';

import React from 'react';
import Link from 'next/link';
import { Facebook, Instagram, Send, Twitter, Youtube } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';

const SOCIAL_LINKS = [
  { name: 'Facebook', href: 'https://facebook.com/alkoorra', Icon: Facebook },
  { name: 'X / Twitter', href: 'https://x.com/alkoorra', Icon: Twitter },
  { name: 'YouTube', href: 'https://youtube.com/@alkoorra', Icon: Youtube },
  { name: 'Telegram', href: 'https://t.me/alkoorra', Icon: Send },
  { name: 'Instagram', href: 'https://instagram.com/alkoorra', Icon: Instagram },
];

export function SiteFooter() {
  const { dict } = useApp();

  return (
    <footer className="mt-12 border-t border-[#E5E7EB] dark:border-[#2A2A2A] bg-white dark:bg-[#181818]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <Link
              href="/"
              className="inline-block text-lg font-extrabold text-[#931800] dark:text-[#ff6b4a]"
            >
              {dict.brandDual} · alkoorra.com
            </Link>
            <p className="text-sm leading-relaxed text-[#6B7280] dark:text-slate-400 max-w-md">
              {dict.tagline}
            </p>
            <p className="text-xs leading-relaxed text-[#6B7280] dark:text-slate-500 max-w-md">
              {dict.footer.editorialNote}
            </p>
            <div className="flex items-center gap-2 pt-2">
              {SOCIAL_LINKS.map(({ name, href, Icon }) => (
                <a
                  key={name}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={name}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] text-[#6B7280] hover:border-[#931800] hover:text-[#931800] dark:text-slate-400 dark:hover:text-white transition-colors"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#1A1A1A] dark:text-white mb-3">
              {dict.footer.companyTitle}
            </h3>
            <ul className="space-y-2 text-sm text-[#6B7280] dark:text-slate-400">
              <li>
                <Link href="/about" className="hover:text-[#931800] dark:hover:text-[#ff6b4a] transition-colors">
                  {dict.footer.about}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#931800] dark:hover:text-[#ff6b4a] transition-colors">
                  {dict.footer.contact}
                </Link>
              </li>
              <li>
                <Link href="/watch" className="hover:text-[#931800] dark:hover:text-[#ff6b4a] transition-colors">
                  {dict.nav.watch}
                </Link>
              </li>
              <li>
                <Link href="/standings" className="hover:text-[#931800] dark:hover:text-[#ff6b4a] transition-colors">
                  {dict.nav.standings}
                </Link>
              </li>
              <li>
                <Link href="/news" className="hover:text-[#931800] dark:hover:text-[#ff6b4a] transition-colors">
                  {dict.nav.news}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#1A1A1A] dark:text-white mb-3">
              {dict.footer.legalTitle}
            </h3>
            <ul className="space-y-2 text-sm text-[#6B7280] dark:text-slate-400">
              <li>
                <Link href="/privacy" className="hover:text-[#931800] dark:hover:text-[#ff6b4a] transition-colors">
                  {dict.footer.privacy}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#931800] dark:hover:text-[#ff6b4a] transition-colors">
                  {dict.footer.terms}
                </Link>
              </li>
              <li>
                <Link href="/cookies" className="hover:text-[#931800] dark:hover:text-[#ff6b4a] transition-colors">
                  {dict.footer.cookies}
                </Link>
              </li>
              <li>
                <Link href="/disclaimer" className="hover:text-[#931800] dark:hover:text-[#ff6b4a] transition-colors">
                  {dict.footer.disclaimer}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#E5E7EB] dark:border-[#2A2A2A] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#6B7280] dark:text-slate-400">
          <p>{dict.footer.rights}</p>
          <p>alkoorra.com</p>
        </div>
      </div>
    </footer>
  );
}
