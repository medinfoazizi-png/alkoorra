import test from 'node:test';
import assert from 'node:assert/strict';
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
  kickoffIso: '2026-11-30T18:15:00+03:00',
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

test('formatTime formats 18:15 Riyadh time as 06:15 م in Arabic and 18:15 in FR/EN', () => {
  const arTime = formatTime(SAMPLE_MATCH.kickoffIso, 'ar');
  assert.match(arTime, /06:15/);
  assert.match(arTime, /م/);
  assert.doesNotMatch(arTime, /[\u0660-\u0669]|AM|PM/);

  assert.equal(formatTime(SAMPLE_MATCH.kickoffIso, 'fr'), '18:15');
  assert.equal(formatTime(SAMPLE_MATCH.kickoffIso, 'en'), '18:15');
});

test('formatDate translates weekday/month names while keeping Latin digits', () => {
  const arDate = formatDate(SAMPLE_MATCH.kickoffIso, 'ar', { includeYear: true });
  const frDate = formatDate(SAMPLE_MATCH.kickoffIso, 'fr', { includeYear: true });
  const enDate = formatDate(SAMPLE_MATCH.kickoffIso, 'en', { includeYear: true });

  assert.match(arDate, /30/);
  assert.match(arDate, /2026/);
  assert.doesNotMatch(arDate, /[\u0660-\u0669]/);

  assert.match(frDate, /30/);
  assert.match(frDate, /2026/);
  assert.match(enDate, /30/);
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
