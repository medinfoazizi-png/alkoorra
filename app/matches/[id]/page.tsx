import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getAllLeagues, getMatchById } from '@/lib/data/football-service';
import { getServerLocale } from '@/lib/i18n/server';
import { getSiteUrl, sanitizeSlug, tLoc } from '@/lib/utils';
import { toMoroccoIsoWithOffset } from '@/lib/time';
import { MatchDetailView } from '@/components/football/MatchDetailView';
import { AdSlot } from '@/components/ads/AdSlot';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const match = await getMatchById(sanitizeSlug(id));
  if (!match) {
    return { title: 'Match Not Found' };
  }

  const locale = await getServerLocale();
  const siteUrl = getSiteUrl();
  const home = tLoc(match.homeTeam.name, locale);
  const away = tLoc(match.awayTeam.name, locale);
  const title =
    locale === 'ar'
      ? `${home} ضد ${away} — النتيجة المباشرة والتفاصيل`
      : locale === 'fr'
        ? `${home} vs ${away} — Score, compositions et statistiques`
        : `${home} vs ${away} — Live Score, Lineups & Stats`;

  const description =
    locale === 'ar'
      ? `تابع تفاصيل مباراة ${home} و${away}: النتيجة، المسجلون، التشكيلة الأساسية، والإحصائيات على الكورة.`
      : `Match details for ${home} vs ${away}: live score, timeline events, lineups, and key stats on AlKoorra.`;

  const canonical = `${siteUrl}/matches/${match.id}`;

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        ar: canonical,
        fr: `${canonical}?lang=fr`,
        en: `${canonical}?lang=en`,
      },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'website',
    },
  };
}

export default async function MatchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const match = await getMatchById(sanitizeSlug(id));
  if (!match) {
    notFound();
  }

  const locale = await getServerLocale();
  const leagues = getAllLeagues();
  const league = leagues.find((l) => l.slug === match.leagueSlug);
  const siteUrl = getSiteUrl();

  const homeName = tLoc(match.homeTeam.name, locale);
  const awayName = tLoc(match.awayTeam.name, locale);

  const sportsEventJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SportsEvent',
    name: `${homeName} vs ${awayName}`,
    startDate: toMoroccoIsoWithOffset(match.kickoffIso),
    eventStatus:
      match.status === 'POSTPONED'
        ? match.statusCode === 'CANC' || match.statusCode === 'ABD'
          ? 'https://schema.org/EventCancelled'
          : 'https://schema.org/EventPostponed'
        : 'https://schema.org/EventScheduled',
    location: match.venue
      ? {
          '@type': 'Place',
          name: tLoc(match.venue, locale),
        }
      : undefined,
    homeTeam: {
      '@type': 'SportsTeam',
      name: homeName,
    },
    awayTeam: {
      '@type': 'SportsTeam',
      name: awayName,
    },
    url: `${siteUrl}/matches/${match.id}`,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(sportsEventJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <div className="space-y-6">
        <AdSlot variant="header" />
        <MatchDetailView initialMatch={match} league={league} />
        <AdSlot variant="footer" />
      </div>
    </>
  );
}
