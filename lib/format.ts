import { FOOTBALL_CONFIG } from './config/football';
import type { Locale } from './types';

const NUMBER_LOCALE_MAP: Record<Locale, string> = {
  ar: 'ar-u-nu-latn',
  fr: 'fr-FR',
  en: 'en-US',
};

const DATE_LOCALE_MAP: Record<Locale, string> = {
  ar: 'ar-u-nu-latn',
  fr: 'fr-FR',
  en: 'en-US',
};

const TIME_LOCALE_MAP: Record<Locale, string> = {
  ar: 'ar-u-nu-latn',
  fr: 'fr-FR',
  en: 'en-US',
};

function parseWallClockDate(input: Date | string): Date | null {
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }

  const trimmed = input.trim();
  if (!trimmed) return null;

  // YYYY-MM-DD -> midday Riyadh time to avoid day boundary shifts
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const dt = new Date(`${trimmed}T12:00:00+03:00`);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  // Plain HH:mm or HH:mm:ss wall-clock time (assumed Riyadh time)
  const hhmm = trimmed.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (hhmm) {
    const sec = hhmm[3] ?? '00';
    const dt = new Date(`2026-01-01T${hhmm[1]}:${hhmm[2]}:${sec}+03:00`);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  const dt = new Date(trimmed);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

/**
 * Formats any number using Intl.NumberFormat with explicit numberingSystem: "latn"
 * so digits always stay Latin (0123456789) in every locale (ar, fr, en).
 */
export function formatNumber(
  n: number | string,
  locale: Locale,
  options?: Intl.NumberFormatOptions
): string {
  const intlLocale = NUMBER_LOCALE_MAP[locale] ?? NUMBER_LOCALE_MAP.ar;

  if (typeof n === 'number') {
    if (!Number.isFinite(n)) return '';
    return new Intl.NumberFormat(intlLocale, {
      useGrouping: false,
      maximumFractionDigits: 4,
      ...options,
      numberingSystem: 'latn',
    }).format(n);
  }

  const trimmed = n.trim();
  if (!trimmed) return '';

  const parsed = Number(trimmed);
  if (!Number.isNaN(parsed) && Number.isFinite(parsed)) {
    const dotIndex = trimmed.indexOf('.');
    const decimals = dotIndex >= 0 ? Math.min(4, trimmed.length - dotIndex - 1) : 0;
    return new Intl.NumberFormat(intlLocale, {
      useGrouping: false,
      minimumFractionDigits: decimals,
      maximumFractionDigits: Math.max(decimals, 4),
      ...options,
      numberingSystem: 'latn',
    }).format(parsed);
  }

  // Fallback for strings containing embedded numbers
  return trimmed.replace(/\d+/g, (digits) =>
    new Intl.NumberFormat(intlLocale, {
      useGrouping: false,
      maximumFractionDigits: 0,
      ...options,
      numberingSystem: 'latn',
    }).format(Number(digits))
  );
}

/**
 * Formats match statistics values (integers, decimals like "1.82", or percentages like "62%").
 */
export function formatStatValue(value: number | string, locale: Locale): string {
  if (typeof value === 'string' && value.trim().endsWith('%')) {
    const numeric = Number(value.trim().slice(0, -1));
    if (!Number.isNaN(numeric) && Number.isFinite(numeric)) {
      const intlLocale = NUMBER_LOCALE_MAP[locale] ?? NUMBER_LOCALE_MAP.ar;
      return new Intl.NumberFormat(intlLocale, {
        style: 'percent',
        maximumFractionDigits: 1,
        numberingSystem: 'latn',
      }).format(numeric / 100);
    }
  }
  return formatNumber(value, locale);
}

/**
 * Formats tactical formation strings such as "4-3-3" using Latin digits across locales.
 */
export function formatFormation(formation: string, locale: Locale): string {
  return formation.replace(/\d+/g, (digits) => formatNumber(Number(digits), locale));
}

/**
 * Formats a match score as "home - away" in Latin digits via formatNumber (numberingSystem: "latn").
 * Visual placement next to each team is handled by the 3-column [home + homeScore] - [awayScore + away] layout.
 */
export function formatScore(
  home: number | null | undefined,
  away: number | null | undefined,
  locale: Locale
): string {
  if (home == null || away == null) return '';
  return `${formatNumber(home, locale)} - ${formatNumber(away, locale)}`;
}

/**
 * Formats match minutes and stoppage time in Latin digits (e.g. "67'", "90+3'").
 */
export function formatMinute(
  min: number | string | null | undefined,
  locale: Locale,
  extraMinute?: number | null
): string {
  if (min == null || min === '') return '';

  if (typeof min === 'string' && min.includes('+')) {
    const [baseRaw, extraRaw] = min.split('+');
    const baseNum = Number(baseRaw.trim());
    const extraNum = Number(extraRaw.trim());
    const baseFormatted = Number.isNaN(baseNum)
      ? formatNumber(baseRaw.trim(), locale)
      : formatNumber(baseNum, locale);
    const extraFormatted = Number.isNaN(extraNum)
      ? formatNumber(extraRaw.trim(), locale)
      : formatNumber(extraNum, locale);
    return `${baseFormatted}+${extraFormatted}'`;
  }

  const baseFormatted = formatNumber(min, locale);
  if (extraMinute != null && extraMinute > 0) {
    return `${baseFormatted}+${formatNumber(extraMinute, locale)}'`;
  }
  return `${baseFormatted}'`;
}

/**
 * Formats kickoff or clock time in Asia/Riyadh timezone with explicit numberingSystem: "latn":
 * - Arabic ('ar'): 12-hour with ص/م and Latin digits (e.g. "06:15 م")
 * - French / English ('fr' | 'en'): 24-hour Latin digits (e.g. "18:15")
 */
export function formatTime(
  date: Date | string,
  locale: Locale,
  options?: { includeSeconds?: boolean }
): string {
  const dt = parseWallClockDate(date);
  if (!dt) return typeof date === 'string' ? date : '';

  const includeSeconds = options?.includeSeconds ?? false;
  const intlLocale = TIME_LOCALE_MAP[locale] ?? TIME_LOCALE_MAP.ar;

  if (locale === 'ar') {
    return new Intl.DateTimeFormat(intlLocale, {
      timeZone: FOOTBALL_CONFIG.TIMEZONE,
      numberingSystem: 'latn',
      hour: '2-digit',
      minute: '2-digit',
      ...(includeSeconds ? { second: '2-digit' } : {}),
      hour12: true,
    }).format(dt);
  }

  return new Intl.DateTimeFormat(intlLocale, {
    timeZone: FOOTBALL_CONFIG.TIMEZONE,
    numberingSystem: 'latn',
    hour: '2-digit',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
    hourCycle: 'h23',
  }).format(dt);
}

/**
 * Formats calendar dates (weekday/day/month/year) in Asia/Riyadh timezone with explicit numberingSystem: "latn".
 */
export function formatDate(
  date: Date | string,
  locale: Locale,
  options?: { includeYear?: boolean; weekday?: boolean }
): string {
  const dt = parseWallClockDate(date);
  if (!dt) return typeof date === 'string' ? date : '';

  const intlLocale = DATE_LOCALE_MAP[locale] ?? DATE_LOCALE_MAP.ar;
  const includeWeekday = options?.weekday !== false;
  const includeYear = options?.includeYear ?? false;

  return new Intl.DateTimeFormat(intlLocale, {
    timeZone: FOOTBALL_CONFIG.TIMEZONE,
    calendar: 'gregory',
    numberingSystem: 'latn',
    ...(includeWeekday ? { weekday: 'short' as const } : {}),
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: 'numeric' as const } : {}),
  }).format(dt);
}
