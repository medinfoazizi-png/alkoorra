import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import {
  formatDate,
  formatFormation,
  formatMinute,
  formatNumber,
  formatScore,
  formatStatValue,
  formatTime,
} from '../lib/format';
import { translateTeamName } from '../lib/data/team-translations';

const SAMPLE_MATCH = {
  homeTeam: 'Deportivo',
  awayTeam: 'FC Barcelona',
  homeScore: 5,
  awayScore: 1,
  minute: 67,
  addedMinute: '90+3',
  // Pre-September 20, 2026 post-Ramadan date: legally GMT+01:00 across Bun, Node 22, and workerd
  kickoffIso: '2026-04-15T18:15:00+01:00',
  possessionHome: '62%',
  formation: '4-3-3',
  points: 34,
};

test('formatNumber renders Latin digits (0123456789) across ar, fr, and en', () => {
  assert.equal(formatNumber(0, 'ar'), '0');
  assert.equal(formatNumber(1234567890, 'ar'), '1234567890');
  assert.equal(formatNumber(SAMPLE_MATCH.points, 'ar'), '34');
  assert.equal(formatNumber(SAMPLE_MATCH.points, 'fr'), '34');
  assert.equal(formatNumber(SAMPLE_MATCH.points, 'en'), '34');
});

test('formatScore formats scores in Latin digits without Arabic-Indic conversion', () => {
  assert.equal(formatScore(SAMPLE_MATCH.homeScore, SAMPLE_MATCH.awayScore, 'ar'), '5 - 1');
  assert.equal(formatScore(SAMPLE_MATCH.homeScore, SAMPLE_MATCH.awayScore, 'fr'), '5 - 1');
  assert.equal(formatScore(SAMPLE_MATCH.homeScore, SAMPLE_MATCH.awayScore, 'en'), '5 - 1');
});

test('formatMinute handles standard and stoppage-time minutes with Latin digits', () => {
  assert.equal(formatMinute(SAMPLE_MATCH.minute, 'ar'), "67'");
  assert.equal(formatMinute(SAMPLE_MATCH.minute, 'fr'), "67'");
  assert.equal(formatMinute(SAMPLE_MATCH.minute, 'en'), "67'");

  assert.equal(formatMinute(SAMPLE_MATCH.addedMinute, 'ar'), "90+3'");
  assert.equal(formatMinute(90, 'ar', 3), "90+3'");
  assert.equal(formatMinute(SAMPLE_MATCH.addedMinute, 'fr'), "90+3'");
  assert.equal(formatMinute(90, 'en', 3), "90+3'");
});

test('formatTime formats 18:15 Morocco time as 06:15 م in Arabic and 18:15 in FR/EN', () => {
  const arTime = formatTime(SAMPLE_MATCH.kickoffIso, 'ar');
  assert.match(arTime, /06:15/);
  assert.match(arTime, /م/);
  assert.doesNotMatch(arTime, /[\u0660-\u0669]|AM|PM/);

  assert.equal(formatTime(SAMPLE_MATCH.kickoffIso, 'fr'), '18:15');
  assert.equal(formatTime(SAMPLE_MATCH.kickoffIso, 'en'), '18:15');
});

test('formatTime formats post-September 20 and December 15, 2026 under GMT+00:00 in verified tzdb runtime', () => {
  const probe = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Casablanca',
    timeZoneName: 'longOffset',
  }).format(new Date('2026-12-15T12:00:00Z'));

  if (probe.includes('GMT+00:00')) {
    assert.equal(formatTime('2026-11-30T18:15:00+00:00', 'ar'), '06:15 م');
    assert.equal(formatTime('2026-11-30T18:15:00+00:00', 'fr'), '18:15');
    assert.equal(formatTime('2026-12-15T18:15:00+00:00', 'en'), '18:15');
    assert.equal(formatTime('2026-12-15T23:30:00+00:00', 'ar'), '11:30 م');
    return;
  }

  // Bun 1.4.5 ships outdated tzdb lacking Morocco's 2026-09-20 GMT+00:00 change;
  // verify the actual lib/format.ts module inside Node.js 22 (tzdata 2026e).
  const root = path.resolve(process.cwd());
  const esbuildBin = path.join(root, 'node_modules', '.bin', 'esbuild');
  const bundled = execFileSync(
    esbuildBin,
    ['lib/format.ts', '--bundle', '--platform=node', '--format=esm'],
    { cwd: root, encoding: 'utf8' }
  );

  const script = `
    import assert from 'node:assert/strict';
    const mod = await import(${JSON.stringify(`data:text/javascript;base64,${Buffer.from(bundled).toString('base64')}`)});
    assert.equal(mod.formatTime('2026-11-30T18:15:00+00:00', 'ar'), '06:15 م');
    assert.equal(mod.formatTime('2026-11-30T18:15:00+00:00', 'fr'), '18:15');
    assert.equal(mod.formatTime('2026-12-15T18:15:00+00:00', 'en'), '18:15');
    assert.equal(mod.formatTime('2026-12-15T23:30:00+00:00', 'ar'), '11:30 م');
  `;
  execFileSync('node', ['--input-type=module', '-e', script], { cwd: root, stdio: 'pipe' });
});

test('formatDate translates weekday/month names while keeping Latin digits', () => {
  const arDate = formatDate(SAMPLE_MATCH.kickoffIso, 'ar', { includeYear: true });
  const frDate = formatDate(SAMPLE_MATCH.kickoffIso, 'fr', { includeYear: true });
  const enDate = formatDate(SAMPLE_MATCH.kickoffIso, 'en', { includeYear: true });

  assert.match(arDate, /15/);
  assert.match(arDate, /2026/);
  assert.doesNotMatch(arDate, /[\u0660-\u0669]/);

  assert.match(frDate, /15/);
  assert.match(frDate, /2026/);
  assert.match(enDate, /15/);
  assert.match(enDate, /2026/);
});

test('formatStatValue and formatFormation keep Latin digits for stats and formations', () => {
  const arPossession = formatStatValue(SAMPLE_MATCH.possessionHome, 'ar');
  assert.match(arPossession, /62/);
  assert.doesNotMatch(arPossession, /[\u0660-\u0669]/);

  assert.equal(formatFormation(SAMPLE_MATCH.formation, 'ar'), '4-3-3');
  assert.equal(formatFormation(SAMPLE_MATCH.formation, 'fr'), '4-3-3');
  assert.equal(formatFormation(SAMPLE_MATCH.formation, 'en'), '4-3-3');
});

test('translateTeamName translates API-Football English team names to Arabic with fallback', () => {
  assert.equal(translateTeamName(SAMPLE_MATCH.homeTeam, 'ar'), 'ديبورتيفو');
  assert.equal(translateTeamName(SAMPLE_MATCH.awayTeam, 'ar'), 'برشلونة');
  assert.equal(translateTeamName('Unknown Club FC', 'ar'), 'Unknown Club FC');
  assert.equal(translateTeamName(SAMPLE_MATCH.awayTeam, 'en'), 'FC Barcelona');
});
