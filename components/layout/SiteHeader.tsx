'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Clock,
  Facebook,
  Instagram,
  Menu,
  Moon,
  Search,
  Send,
  Sun,
  Twitter,
  X,
  Youtube,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import type { Locale } from '@/lib/types';
import { toMoroccoIsoWithOffset } from '@/lib/time';
import { formatTime } from '@/lib/format';
import { PWAInstallPrompt } from './PWAInstallPrompt';

const SOCIAL_LINKS = [
  { name: 'Facebook', href: 'https://facebook.com/alkoorra', Icon: Facebook },
  { name: 'X / Twitter', href: 'https://x.com/alkoorra', Icon: Twitter },
  { name: 'YouTube', href: 'https://youtube.com/@alkoorra', Icon: Youtube },
  { name: 'Telegram', href: 'https://t.me/alkoorra', Icon: Send },
  { name: 'Instagram', href: 'https://instagram.com/alkoorra', Icon: Instagram },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { locale, setLocale, theme, toggleTheme, dict, setIsSearchOpen } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setNow(new Date());
    });
    const intervalId = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(intervalId);
    };
  }, []);

  const moroccoClock = now ? formatTime(now, locale, { includeSeconds: true }) : '';
  const moroccoClockIso = now ? toMoroccoIsoWithOffset(now) : undefined;

  const navItems = [
    { href: '/', label: dict.nav.home, matchExact: true },
    { href: '/#matches', label: dict.nav.matches, matchExact: false },
    { href: '/watch', label: dict.nav.watch, matchPrefix: '/watch' },
    { href: '/standings', label: dict.nav.standings, matchPrefix: '/standings' },
    { href: '/news', label: dict.nav.news, matchPrefix: '/news' },
    { href: '/contact', label: dict.nav.contact, matchPrefix: '/contact' },
  ];

  const locales: Locale[] = ['ar', 'fr', 'en'];

  return (
    <header className="sticky top-0 z-40 shadow-xs">
      {/* Main Red-Accented Header Bar */}
      <div className="border-b border-[#E5E7EB] dark:border-[#2A2A2A] bg-white/95 dark:bg-[#121212]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 md:h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Logo "AlKoorra / الكورة" */}
          <Link
            href="/"
            className="flex items-center gap-2.5 text-lg md:text-xl font-extrabold tracking-tight text-[#1A1A1A] dark:text-white whitespace-nowrap shrink-0"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#931800] text-white font-black text-sm shadow-xs">
              K
            </span>
            <span>{dict.brandDual}</span>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center gap-4 xl:gap-5 text-sm font-bold text-[#1A1A1A] dark:text-slate-200"
          >
            {navItems.map((item) => {
              const active = item.matchExact
                ? pathname === '/'
                : item.matchPrefix
                  ? pathname.startsWith(item.matchPrefix)
                  : false;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'border-[#931800] text-[#931800] dark:text-[#ff6b4a]'
                      : 'border-transparent hover:text-[#931800] dark:hover:text-[#ff6b4a]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Utility + Social + Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Desktop Social Links */}
            <div className="hidden xl:flex items-center gap-1 pe-2 border-e border-[#E5E7EB] dark:border-[#2A2A2A]">
              {SOCIAL_LINKS.map(({ name, href, Icon }) => (
                <a
                  key={name}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={name}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#931800]/10 hover:text-[#931800] dark:text-slate-400 dark:hover:text-white transition-colors"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label={dict.nav.search}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#1E1E1E] px-2.5 text-xs font-semibold text-[#1A1A1A] dark:text-slate-200 hover:border-[#931800] hover:text-[#931800] transition-colors cursor-pointer"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline whitespace-nowrap">{dict.nav.search}</span>
            </button>

            <div
              role="group"
              aria-label="Language"
              className="hidden sm:flex items-center rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#1E1E1E] p-0.5"
            >
              {locales.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  className={`min-h-[34px] px-2 text-[11px] font-bold uppercase rounded-lg transition-colors cursor-pointer ${
                    locale === code
                      ? 'bg-[#931800] text-white'
                      : 'text-[#6B7280] dark:text-slate-400 hover:text-[#1A1A1A] dark:hover:text-white'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#1E1E1E] text-[#1A1A1A] dark:text-slate-200 hover:border-[#931800] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <PWAInstallPrompt />

            {/* Mobile Hamburger Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#1E1E1E] text-[#1A1A1A] dark:text-slate-100 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Fixed Morocco Time & Live Clock Strip under Header */}
      <div className="bg-[#931800] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 py-1 text-[11px] sm:text-xs font-medium">
          <div className="flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 shrink-0 opacity-90" />
            <span>{dict.timezonePrefix}</span>
            {moroccoClock && (
              <>
                <span aria-hidden="true" className="opacity-70">
                  ·
                </span>
                <time
                  dir={locale === 'ar' ? 'rtl' : 'ltr'}
                  dateTime={moroccoClockIso}
                  className="inline-block [unicode-bidi:isolate] font-mono-nums font-bold tracking-tight"
                >
                  {moroccoClock}
                </time>
              </>
            )}
          </div>
          <span className="hidden sm:inline opacity-90">alkoorra.com</span>
        </div>
      </div>

      {/* Mobile Hamburger Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-b border-[#E5E7EB] dark:border-[#2A2A2A] bg-white dark:bg-[#181818] px-4 py-4 space-y-4">
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-bold text-[#1A1A1A] dark:text-slate-100 hover:bg-[#F5F5F5] dark:hover:bg-[#242424] hover:text-[#931800]"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center justify-between pt-3 border-t border-[#E5E7EB] dark:border-[#2A2A2A]">
            <div className="flex items-center gap-1 rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#121212] p-1">
              {locales.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setLocale(code);
                    setMobileMenuOpen(false);
                  }}
                  className={`px-3 py-1 text-xs font-bold uppercase rounded-lg cursor-pointer ${
                    locale === code
                      ? 'bg-[#931800] text-white'
                      : 'text-[#6B7280] dark:text-slate-400'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              {SOCIAL_LINKS.map(({ name, href, Icon }) => (
                <a
                  key={name}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={name}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#6B7280] hover:text-[#931800] dark:text-slate-300"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
