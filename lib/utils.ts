import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Locale, LocalizedString } from './types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getSiteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.APP_URL ||
    'https://alkoorra.com'
  ).replace(/\/$/, '');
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
