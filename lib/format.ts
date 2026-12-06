import type { Locale } from './types';

const NUMBER_LOCALE_MAP: Record<Locale, string> = {
  ar: 'ar-u-nu-latn',
  fr: 'fr-FR',
  en: 'en-US',
};

const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000;

const WEEKDAYS: Record<Locale, readonly string[]> = {
  ar: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
  fr: ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

const MONTHS: Record<Locale, readonly string[]> = {
  ar: [
    'يناير',
    'فبراير',
    'مارس',
    'أبريل',
    'مايو',
    'يونيو',
    'يوليو',
    'أغسطس',
    'سبتمبر',
    'أكتوبر',
    'نوفمبر',
    'ديسمبر',
  ],
  fr: [
    'janv.',
    'févr.',
    'mars',
    'avr.',
    'mai',
    'juin',
    'juil.',
    'août',
    'sept.',
    'oct.',
    'nov.',
    'déc.',
  ],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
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

function toRiyadhWallClock(dt: Date) {
  const shifted = new Date(dt.getTime() + RIYADH_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    monthIndex: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekdayIndex: shifted.getUTCDay(),
    hours24: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
    seconds: shifted.getUTCSeconds(),
  };
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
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
      return `${formatNumber(numeric, locale, { maximumFractionDigits: 1 })}%`;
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
 * Formats kickoff or clock time in Asia/Riyadh (UTC+3) deterministically across server and client:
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
  const { hours24, minutes, seconds } = toRiyadhWallClock(dt);
  const mm = pad2(minutes);
  const ss = pad2(seconds);

  if (locale === 'ar') {
    const period = hours24 >= 12 ? 'م' : 'ص';
    const hour12 = hours24 % 12 || 12;
    const hh = pad2(hour12);
    return includeSeconds ? `${hh}:${mm}:${ss} ${period}` : `${hh}:${mm} ${period}`;
  }

  const hh = pad2(hours24);
  return includeSeconds ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
}

/**
 * Formats calendar dates (weekday/day/month/year) in Asia/Riyadh (UTC+3) deterministically
 * across server and client ICU implementations while keeping Latin digits.
 */
export function formatDate(
  date: Date | string,
  locale: Locale,
  options?: { includeYear?: boolean; weekday?: boolean }
): string {
  const dt = parseWallClockDate(date);
  if (!dt) return typeof date === 'string' ? date : '';

  const includeWeekday = options?.weekday !== false;
  const includeYear = options?.includeYear ?? false;
  const { year, monthIndex, day, weekdayIndex } = toRiyadhWallClock(dt);

  const weekdayName = WEEKDAYS[locale][weekdayIndex];
  const monthName = MONTHS[locale][monthIndex];
  const dayStr = formatNumber(day, locale);
  const yearStr = formatNumber(year, locale);

  if (locale === 'ar') {
    const datePart = includeYear ? `${dayStr} ${monthName} ${yearStr}` : `${dayStr} ${monthName}`;
    return includeWeekday ? `${weekdayName}، ${datePart}` : datePart;
  }

  if (locale === 'fr') {
    const datePart = includeYear ? `${dayStr} ${monthName} ${yearStr}` : `${dayStr} ${monthName}`;
    return includeWeekday ? `${weekdayName} ${datePart}` : datePart;
  }

  const datePart = includeYear ? `${monthName} ${dayStr}, ${yearStr}` : `${monthName} ${dayStr}`;
  return includeWeekday ? `${weekdayName}, ${datePart}` : datePart;
}
