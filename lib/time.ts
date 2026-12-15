import { FOOTBALL_CONFIG } from './config/football';
import { formatDate, formatTime } from './format';
import type { Locale, MatchStatus } from './types';

export const RIYADH_TIMEZONE = FOOTBALL_CONFIG.TIMEZONE;

function toValidDate(input: Date | string): Date | null {
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const dt = new Date(`${input}T12:00:00+03:00`);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const dt = new Date(input);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

/**
 * Returns the calendar date (YYYY-MM-DD) in Riyadh (Asia/Riyadh, UTC+3).
 */
export function getRiyadhDateString(dateInput: Date | string = new Date()): string {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    return dateInput;
  }
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}T.*?\+03:00$/.test(dateInput)) {
    return dateInput.slice(0, 10);
  }
  const dt = toValidDate(dateInput) ?? new Date();
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: RIYADH_TIMEZONE,
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
}

/**
 * Checks whether two timestamps / Dates / YYYY-MM-DD strings fall on the same calendar day in Riyadh.
 */
export function isSameRiyadhDay(dateA: Date | string, dateB: Date | string): boolean {
  return getRiyadhDateString(dateA) === getRiyadhDateString(dateB);
}

/**
 * Display-only formatter for times ALREADY returned in Riyadh time (+03:00 ISO or "HH:mm").
 * Performs NO timezone conversion on the frontend — only formats 12-hour AM/PM (ar) or 24-hour (fr/en).
 */
export function formatRiyadhDisplayTime(
  riyadhIsoOrTime: string,
  locale: Locale = 'ar'
): string {
  return formatTime(riyadhIsoOrTime, locale);
}

/**
 * Formats a Date or UTC ISO string in Riyadh time (Asia/Riyadh, UTC+3).
 * Delegates to formatTime() in lib/format.ts so all digits and AM/PM markers match the locale.
 */
export function toRiyadhTime(
  dateInput: Date | string,
  locale: Locale = 'ar',
  options?: { includeSeconds?: boolean }
): string {
  return formatTime(dateInput, locale, options);
}

/**
 * Returns 24-hour "HH:mm" in Asia/Riyadh for canonical time fields.
 */
export function getRiyadhTime24(dateInput: Date | string): string {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}T(\d{2}):(\d{2}).*\+03:00$/.test(dateInput)) {
    const m = dateInput.match(/T(\d{2}:\d{2})/);
    if (m) return m[1];
  }
  return toRiyadhTime(dateInput, 'en');
}

/**
 * Formats a Date or ISO string as ISO-8601 with explicit +03:00 offset (for JSON-LD & sitemaps).
 */
export function toRiyadhIsoWithOffset(dateInput: Date | string = new Date()): string {
  if (
    typeof dateInput === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+03:00$/.test(dateInput)
  ) {
    return dateInput;
  }
  const dt = toValidDate(dateInput) ?? new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: RIYADH_TIMEZONE,
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(dt);

  const map = new Map<string, string>();
  for (const part of parts) {
    map.set(part.type, part.value);
  }

  const y = map.get('year') || '2026';
  const m = map.get('month') || '01';
  const d = map.get('day') || '01';
  const hh = map.get('hour') || '00';
  const mm = map.get('minute') || '00';
  const ss = map.get('second') || '00';

  return `${y}-${m}-${d}T${hh}:${mm}:${ss}+03:00`;
}

/**
 * Shifts a Riyadh YYYY-MM-DD calendar date by deltaDays.
 */
export function shiftRiyadhDate(baseDate: string, deltaDays: number): string {
  const [y, m, d] = baseDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return getRiyadhDateString(dt);
}

/**
 * Formats a calendar date or ISO string for display in Riyadh timezone.
 */
export function formatRiyadhDisplayDate(dateInput: Date | string, locale: Locale): string {
  return formatDate(dateInput, locale);
}

/**
 * Returns true if a match is currently active or within its Riyadh live window.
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
 * Comparator sorting matches chronologically by kickoff time in Riyadh time.
 */
export function compareByRiyadhKickoff(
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
