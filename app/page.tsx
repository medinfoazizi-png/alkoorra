import type { Metadata } from 'next';
import { getAllArticles } from '@/lib/data/articles';
import { getAllLeagues, getMatchesByDate } from '@/lib/data/football-service';
import { getServerLocale } from '@/lib/i18n/server';
import { getSiteUrl } from '@/lib/utils';
import { getMoroccoDateString } from '@/lib/time';
import { HomeView } from '@/components/home/HomeView';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const siteUrl = getSiteUrl();

  const titles = {
    ar: 'الكورة | نتائج المباريات المباشرة اليوم وترتيب الدوريات — alkoorra.com',
    fr: 'AlKoorra | Scores de football en direct, classements et actualités',
    en: 'AlKoorra | Live Football Scores, Standings & Match Center',
  };

  const descriptions = {
    ar: 'تابع نتائج مباريات اليوم مباشرة للبطولة الاحترافية، الدوري الإنجليزي، الإسباني، ودوري أبطال أوروبا وأفريقيا لحظة بلحظة على الكورة.',
    fr: 'Suivez les matchs en direct de la Botola Pro, Premier League, Liga, Ligue des Champions UEFA et CAF sur AlKoorra.',
    en: 'Follow live football scores, match minutes, standings, and analysis across Botola Pro, Premier League, La Liga, UCL, and AFCON.',
  };

  return {
    title: titles[locale],
    description: descriptions[locale],
    alternates: {
      canonical: siteUrl,
      languages: {
        ar: siteUrl,
        fr: `${siteUrl}?lang=fr`,
        en: `${siteUrl}?lang=en`,
      },
    },
    openGraph: {
      title: titles[locale],
      description: descriptions[locale],
      url: siteUrl,
      type: 'website',
    },
  };
}

export default async function HomePage() {
  const today = getMoroccoDateString();
  const [{ matches, delayed, unavailable, error }, leagues, articles] = await Promise.all([
    getMatchesByDate(today),
    Promise.resolve(getAllLeagues()),
    Promise.resolve(getAllArticles()),
  ]);

  const siteUrl = getSiteUrl();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'AlKoorra',
    alternateName: 'الكورة',
    url: siteUrl,
    inLanguage: ['ar', 'fr', 'en'],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <HomeView
        initialDate={today}
        initialMatches={matches}
        initialDelayed={delayed}
        initialUnavailable={unavailable}
        initialError={error ?? null}
        leagues={leagues}
        articles={articles}
      />
    </>
  );
}
