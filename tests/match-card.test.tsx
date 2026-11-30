import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import Module from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { LeagueInfo, Locale, Match } from '../lib/types';

// Resolve `@/*` path aliases against the compiled test output directory before requiring app modules
const compiledRoot = path.resolve(__dirname, '..');
const moduleApi = Module as unknown as {
  _resolveFilename: (
    request: string,
    parent: NodeModule | undefined,
    isMain: boolean,
    options?: unknown
  ) => string;
};
const origResolveFilename = moduleApi._resolveFilename;
moduleApi._resolveFilename = function (request, parent, isMain, options) {
  if (request.startsWith('@/')) {
    return origResolveFilename.call(
      this,
      path.join(compiledRoot, request.slice(2)),
      parent,
      isMain,
      options
    );
  }
  return origResolveFilename.call(this, request, parent, isMain, options);
};

const { MatchCard } = require('../components/football/MatchCard') as typeof import('../components/football/MatchCard');
const { AppContext } = require('../components/providers/AppProvider') as typeof import('../components/providers/AppProvider');
const { getDictionary } = require('../lib/i18n/dictionaries') as typeof import('../lib/i18n/dictionaries');
const { translateTeamName } = require('../lib/data/team-translations') as typeof import('../lib/data/team-translations');

const SAMPLE_LEAGUE: LeagueInfo = {
  id: 140,
  slug: 'la-liga',
  name: { ar: 'الدوري الإسباني', fr: 'La Liga', en: 'La Liga' },
  country: { ar: 'إسبانيا', fr: 'Espagne', en: 'Spain' },
  season: 2026,
  accentColor: '#dc2626',
  priority: 3,
};

const SAMPLE_MATCH: Match = {
  id: 'test-deportivo-barca',
  leagueSlug: 'la-liga',
  leagueId: 140,
  date: '2026-11-30',
  kickoffIso: '2026-11-30T18:15:00+03:00',
  kickoffTime: '18:15',
  status: 'LIVE',
  minute: 67,
  homeTeam: {
    id: 'af-team-544',
    name: {
      ar: translateTeamName('Deportivo', 'ar'),
      fr: 'Deportivo',
      en: 'Deportivo',
    },
    shortName: 'DEP',
    primaryColor: '#0055a4',
    secondaryColor: '#ffffff',
    country: { ar: 'إسبانيا', fr: 'Espagne', en: 'Spain' },
    leagueSlug: 'la-liga',
  },
  awayTeam: {
    id: 'af-team-529',
    name: {
      ar: translateTeamName('FC Barcelona', 'ar'),
      fr: 'FC Barcelona',
      en: 'FC Barcelona',
    },
    shortName: 'FCB',
    primaryColor: '#a50044',
    secondaryColor: '#004d98',
    country: { ar: 'إسبانيا', fr: 'Espagne', en: 'Spain' },
    leagueSlug: 'la-liga',
  },
  homeScore: 5,
  awayScore: 1,
  tvChannels: ['beIN Sports 1'],
};

const ARABIC_INDIC_DIGIT_RE = /[\u0660-\u0669]/;

function renderMatchCard(locale: Locale): string {
  const dir: 'rtl' | 'ltr' = locale === 'ar' ? 'rtl' : 'ltr';
  const contextValue = {
    locale,
    dir,
    dict: getDictionary(locale),
    setLocale: () => undefined,
    theme: 'light' as const,
    toggleTheme: () => undefined,
    favorites: [],
    toggleFavorite: () => undefined,
    isFavorite: () => false,
    cookieConsent: 'accepted' as const,
    setCookieConsent: () => undefined,
    isSearchOpen: false,
    setIsSearchOpen: () => undefined,
  };

  return renderToStaticMarkup(
    <AppContext.Provider value={contextValue}>
      <MatchCard match={SAMPLE_MATCH} league={SAMPLE_LEAGUE} />
    </AppContext.Provider>
  );
}

test('MatchCard renders in ar, fr, and en with zero Arabic-Indic digits (U+0660..U+0669)', () => {
  for (const locale of ['ar', 'fr', 'en'] as const) {
    const html = renderMatchCard(locale);

    // Must never contain Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩)
    assert.doesNotMatch(
      html,
      ARABIC_INDIC_DIGIT_RE,
      `Found Arabic-Indic digit in rendered MatchCard for locale "${locale}": ${html}`
    );

    // Must render Latin score digits and minute
    assert.match(html, />5</);
    assert.match(html, />1</);
    assert.match(html, /67&#x27;|67'/);

    if (locale === 'ar') {
      assert.match(html, /dir="rtl"/);
      assert.match(html, /06:15 م/);
      // Home block (ديبورتيفو + 5) comes before Away block (1 + برشلونة) in RTL DOM flow (right-to-left)
      const depIdx = html.indexOf('ديبورتيفو');
      const fiveIdx = html.indexOf('>5<');
      const oneIdx = html.indexOf('>1<');
      const barcaIdx = html.indexOf('برشلونة');
      assert.ok(depIdx !== -1 && fiveIdx !== -1 && oneIdx !== -1 && barcaIdx !== -1);
      assert.ok(depIdx < fiveIdx && fiveIdx < oneIdx && oneIdx < barcaIdx);
    } else {
      assert.match(html, /dir="ltr"/);
      assert.match(html, /18:15/);
      // Home block (Deportivo + 5) comes before Away block (1 + FC Barcelona) in LTR DOM flow (left-to-right)
      const depIdx = html.indexOf('Deportivo');
      const fiveIdx = html.indexOf('>5<');
      const oneIdx = html.indexOf('>1<');
      const barcaIdx = html.indexOf('FC Barcelona');
      assert.ok(depIdx !== -1 && fiveIdx !== -1 && oneIdx !== -1 && barcaIdx !== -1);
      assert.ok(depIdx < fiveIdx && fiveIdx < oneIdx && oneIdx < barcaIdx);
    }
  }
});
