import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { FOOTBALL_CONFIG } from '../lib/config/football';
import { getServerSecretStatus, getServerSecretValue } from '../lib/server/env';
import { clearFootballCachesForTest, getDebugSnapshot } from '../lib/data/football-service';
import { getMoroccoDateString, getMoroccoTime24, shiftMoroccoDate, toMoroccoIsoWithOffset } from '../lib/time';
import { formatDate, formatTime } from '../lib/format';

const CF_CONTEXT_SYMBOL = Symbol.for('__cloudflare-context__');
const originalSStatsKey = process.env.SSTATS_API_KEY;
function clearCfContext() { try { delete (globalThis as Record<symbol, unknown>)[CF_CONTEXT_SYMBOL]; } catch { /* noop */ } }
function setCfContext(value: unknown) { Object.defineProperty(globalThis, CF_CONTEXT_SYMBOL, { value, configurable: true, writable: true }); }

describe('SStats secrets and Morocco timezone', () => {
  beforeEach(() => { clearFootballCachesForTest(); clearCfContext(); delete process.env.SSTATS_API_KEY; });
  afterEach(() => { clearCfContext(); if (originalSStatsKey === undefined) delete process.env.SSTATS_API_KEY; else process.env.SSTATS_API_KEY = originalSStatsKey; clearFootballCachesForTest(); });
  it('reads Cloudflare Worker string secrets without exposing their values', async () => {
    const secret = 'sstats-private-test-secret'; setCfContext({ env: { SSTATS_API_KEY: secret } });
    expect(await getServerSecretValue('SSTATS_API_KEY')).toBe(secret);
    expect(await getServerSecretStatus('SSTATS_API_KEY')).toEqual({ configured: true, source: 'cloudflare-worker-secret' });
    const snapshot = await getDebugSnapshot();
    expect(snapshot.sstatsKeyConfigured).toBe(true);
    expect(JSON.stringify(snapshot)).not.toContain(secret);
  });
  it('supports Cloudflare Secrets Store bindings', async () => {
    setCfContext({ env: { SSTATS_API_KEY: { async get() { return 'sstats-store-secret'; } } } });
    expect(await getServerSecretValue('SSTATS_API_KEY')).toBe('sstats-store-secret');
    expect(await getServerSecretStatus('SSTATS_API_KEY')).toEqual({ configured: true, source: 'cloudflare-secrets-store' });
  });
  it('falls back to process.env and reports missing keys safely', async () => {
    process.env.SSTATS_API_KEY = 'local-sstats-key';
    expect(await getServerSecretValue('SSTATS_API_KEY')).toBe('local-sstats-key');
    delete process.env.SSTATS_API_KEY;
    expect(await getServerSecretValue('SSTATS_API_KEY')).toBeNull();
  });
  it('uses Morocco timezone and date boundaries', () => {
    expect(FOOTBALL_CONFIG.TIMEZONE).toBe('Africa/Casablanca');
    expect(getMoroccoDateString('2026-12-15T23:30:00Z')).toBe('2026-12-15');
    expect(getMoroccoTime24('2026-12-15T23:30:00Z')).toBe('23:30');
    expect(shiftMoroccoDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(toMoroccoIsoWithOffset('2026-12-15T23:30:00Z')).toBe('2026-12-15T23:30:00+00:00');
    expect(formatTime('2026-12-15T23:30:00Z', 'en')).toBe('23:30');
    expect(formatDate('2026-12-15T23:30:00Z', 'en')).toContain('Dec 15');
  });
});
