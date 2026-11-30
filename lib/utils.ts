import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Locale, LocalizedString } from './types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getSiteUrl(): string {
  const candidates = [process.env.NEXT_PUBLIC_SITE_URL, process.env.APP_URL];
  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (!trimmed || trimmed === 'MY_APP_URL') continue;
    const normalized = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : trimmed.includes('.')
        ? `https://${trimmed}`
        : '';
    if (!normalized) continue;
    try {
      const parsed = new URL(normalized);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return normalized.replace(/\/$/, '');
      }
    } catch {
      // Try next fallback
    }
  }
  return 'https://alkoorra.com';
}

export function getAdsenseClient(): string | null {
  const raw = (
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT ||
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID ||
    ''
  ).trim();
  return /^ca-pub-\d{10,20}$/.test(raw) ? raw : null;
}

export function tLoc(value: LocalizedString | undefined, locale: Locale): string {
  if (!value) return '';
  return value[locale] || value.ar || value.en;
}

export function isValidIsoDate(value: string | null | undefined): value is string {
  if (!value) return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function sanitizeSlug(input: string): string {
  return input.replace(/[^a-zA-Z0-9_-]/g, '');
}
