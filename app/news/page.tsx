import type { Metadata } from 'next';
import { getAllArticles } from '@/lib/data/articles';
import { getServerLocale } from '@/lib/i18n/server';
import { getSiteUrl } from '@/lib/utils';
import { NewsListView } from '@/components/news/NewsListView';
import { AdSlot } from '@/components/ads/AdSlot';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const siteUrl = getSiteUrl();

  const title =
    locale === 'ar'
      ? 'أخبار كرة القدم والتحليلات التكتيكية — الكورة'
      : locale === 'fr'
        ? 'Actualités et analyses football — AlKoorra'
        : 'Football News & Tactical Analysis — AlKoorra';

  const description =
    locale === 'ar'
      ? 'مقالات وتحليلات حصرية حول البطولة الاحترافية، دوري أبطال أفريقيا، ودوري أبطال أوروبا على الكورة.'
      : 'Editorial football articles, tactical breakdowns, and tournament previews on AlKoorra.';

  const canonical = `${siteUrl}/news`;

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
  };
}

export default function NewsPage() {
  const articles = getAllArticles();

  return (
    <div className="space-y-6">
      <AdSlot variant="header" />
      <NewsListView articles={articles} />
      <AdSlot variant="footer" />
    </div>
  );
}
