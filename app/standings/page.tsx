import type { Metadata } from 'next';
import { getAllLeagues, getLeagueStandings } from '@/lib/data/football-service';
import { getServerLocale } from '@/lib/i18n/server';
import type { CompetitionSlug } from '@/lib/types';
import { getSiteUrl, tLoc } from '@/lib/utils';
import { StandingsView } from '@/components/football/StandingsView';
import { AdSlot } from '@/components/ads/AdSlot';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ league?: string }>;
}): Promise<Metadata> {
  const { league: rawSlug } = await searchParams;
  const leagues = getAllLeagues();
  const league = leagues.find((l) => l.slug === rawSlug) || leagues[0];
  const locale = await getServerLocale();
  const siteUrl = getSiteUrl();
  const leagueName = tLoc(league.name, locale);

  const title =
    locale === 'ar'
      ? `ترتيب ${leagueName} والهدافون — الكورة`
      : locale === 'fr'
        ? `Classement ${leagueName} et meilleurs buteurs — AlKoorra`
        : `${leagueName} Standings & Top Scorers — AlKoorra`;

  const description =
    locale === 'ar'
      ? `جدول ترتيب ${leagueName}، قائمة الهدافين، ونتائج المباريات المحدثة على موقع الكورة.`
      : `Official ${leagueName} league table, top scorers, and fixtures updated on AlKoorra.`;

  const canonical = `${siteUrl}/standings?league=${league.slug}`;

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        ar: canonical,
        fr: `${canonical}&lang=fr`,
        en: `${canonical}&lang=en`,
      },
    },
  };
}

export default async function StandingsPage({
  searchParams,
}: {
  searchParams: Promise<{ league?: string }>;
}) {
  const { league: rawSlug } = await searchParams;
  const leagues = getAllLeagues();
  const validSlugs = new Set<string>(leagues.map((l) => l.slug));
  const selectedSlug: CompetitionSlug =
    rawSlug && validSlugs.has(rawSlug)
      ? (rawSlug as CompetitionSlug)
      : 'botola-pro';

  const { league, standings, topScorers, fixtures, delayed, unavailable, error, sectionStatus } =
    await getLeagueStandings(selectedSlug);

  return (
    <div className="space-y-6">
      <AdSlot variant="header" />
      <StandingsView
        leagues={leagues}
        initialLeague={league}
        initialStandings={standings}
        initialScorers={topScorers}
        initialFixtures={fixtures}
        initialDelayed={delayed}
        initialUnavailable={unavailable}
        initialError={error ?? null}
        initialSectionStatus={sectionStatus}
      />
      <AdSlot variant="footer" />
    </div>
  );
}
