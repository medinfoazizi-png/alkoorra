import { FOOTBALL_CONFIG } from './config/football';
import { formatDate, formatTime } from './format';
import type { Locale, MatchStatus } from './types';

export const MOROCCO_TIMEZONE = FOOTBALL_CONFIG.TIMEZONE;

const MOROCCO_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: MOROCCO_TIMEZONE,
  numberingSystem: 'latn',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const MOROCCO_ISO_PARTS_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: MOROCCO_TIMEZONE,
  numberingSystem: 'latn',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZoneName: 'longOffset',
});

function toValidDate(input: Date | string): Date | null {
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const dt = new Date(`${trimmed}T12:00:00Z`);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const dt = new Date(trimmed);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

/**
 * Returns the calendar date (YYYY-MM-DD) in Morocco (Africa/Casablanca),
 * automatically accounting for DST / Ramadan transitions via Intl.DateTimeFormat.
 */
export function getMoroccoDateString(dateInput: Date | string = new Date()): string {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    return dateInput.trim();
  }
  const dt = toValidDate(dateInput) ?? new Date();
  return MOROCCO_DATE_FORMATTER.format(dt);
}

/**
 * Checks whether two timestamps / Dates / YYYY-MM-DD strings fall on the same calendar day in Morocco.
 */
export function isSameMoroccoDay(dateA: Date | string, dateB: Date | string): boolean {
  return getMoroccoDateString(dateA) === getMoroccoDateString(dateB);
}

/**
 * Display-only formatter for kickoff timestamps or wall-clock "HH:mm" strings in Morocco time.
 * Formats 12-hour AM/PM (ar) or 24-hour (fr/en) with Latin digits.
 */
export function formatMoroccoDisplayTime(
  isoOrTime: string,
  locale: Locale = 'ar'
): string {
  return formatTime(isoOrTime, locale);
}

/**
 * Formats a Date or ISO string in Morocco time (Africa/Casablanca).
 * Delegates to formatTime() in lib/format.ts so all digits and AM/PM markers match the locale.
 */
export function toMoroccoTime(
  dateInput: Date | string,
  locale: Locale = 'ar',
  options?: { includeSeconds?: boolean }
): string {
  return formatTime(dateInput, locale, options);
}

/**
 * Returns 24-hour "HH:mm" in Africa/Casablanca for canonical time fields.
 */
export function getMoroccoTime24(dateInput: Date | string): string {
  return toMoroccoTime(dateInput, 'en');
}

/**
 * Formats a Date or ISO string as ISO-8601 with the accurate Africa/Casablanca offset
 * (+01:00 standard time or +00:00 during Ramadan), for JSON-LD & sitemaps.
 */
export function toMoroccoIsoWithOffset(dateInput: Date | string = new Date()): string {
  const dt = toValidDate(dateInput) ?? new Date();
  const parts = MOROCCO_ISO_PARTS_FORMATTER.formatToParts(dt);

  const map = new Map<string, string>();
  for (const part of parts) {
    map.set(part.type, part.value);
  }

  const y = map.get('year') || '2026';
  const m = map.get('month') || '01';
  const d = map.get('day') || '01';
  const rawHour = Number(map.get('hour') ?? '0') % 24;
  const hh = String(rawHour).padStart(2, '0');
  const mm = map.get('minute') || '00';
  const ss = map.get('second') || '00';
  const tzName = map.get('timeZoneName') || '';
  const offsetMatch = tzName.match(/GMT([+-]\d{2}:\d{2})/);
  const offset = offsetMatch ? offsetMatch[1] : '+00:00';

  return `${y}-${m}-${d}T${hh}:${mm}:${ss}${offset}`;
}

/**
 * Shifts a Morocco YYYY-MM-DD calendar date by deltaDays, returning consecutive calendar dates
 * even across Ramadan DST changes, month ends, and leap years.
 */
export function shiftMoroccoDate(baseDate: string, deltaDays: number): string {
  const [y, m, d] = baseDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return getMoroccoDateString(dt);
}

/**
 * Formats a calendar date or ISO string for display in Morocco timezone.
 */
export function formatMoroccoDisplayDate(dateInput: Date | string, locale: Locale): string {
  return formatDate(dateInput, locale);
}

/**
 * Returns true if a match is currently active or within its live window.
 */
export function isMatchInLiveWindow(
  match: { kickoffIso: string; status: MatchStatus },
  nowMs: number = Date.now()
): boolean {
  if (match.status === 'LIVE') return true;
  if (match.status === 'FINISHED' || match.status === 'POSTPONED') return false;

  const kickoffMs = Date.parse(match.kickoffIso);
  if (Number.isNaN(kickoffMs)) return false;

  const preMs = FOOTBALL_CONFIG.LIVE_WINDOW.PRE_MATCH_MINUTES * 60 * 1000;
  const postMs = FOOTBALL_CONFIG.LIVE_WINDOW.POST_KICKOFF_MINUTES * 60 * 1000;
  return nowMs >= kickoffMs - preMs && nowMs <= kickoffMs + postMs;
}

/**
 * Comparator sorting matches chronologically by kickoff instant.
 */
export function compareByMoroccoKickoff(
  a: { kickoffIso: string },
  b: { kickoffIso: string }
): number {
  const tA = Date.parse(a.kickoffIso);
  const tB = Date.parse(b.kickoffIso);
  if (Number.isNaN(tA) && Number.isNaN(tB)) return 0;
  if (Number.isNaN(tA)) return 1;
  if (Number.isNaN(tB)) return -1;
  return tA - tB;
}
