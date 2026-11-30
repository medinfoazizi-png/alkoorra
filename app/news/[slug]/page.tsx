import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getAllArticles, getArticleBySlug } from '@/lib/data/articles';
import { getServerLocale } from '@/lib/i18n/server';
import { getSiteUrl, tLoc } from '@/lib/utils';
import { ArticleDetailView } from '@/components/news/ArticleDetailView';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticleBySlug(slug);
  if (!article) {
    return { title: 'Article Not Found' };
  }

  const locale = await getServerLocale();
  const siteUrl = getSiteUrl();
  const title = tLoc(article.title, locale);
  const description = tLoc(article.excerpt, locale);
  const canonical = `${siteUrl}/news/${article.slug}`;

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
      type: 'article',
      title,
      description,
      url: canonical,
      publishedTime: article.publishedAt,
      authors: [article.author],
      images: [{ url: article.image }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [article.image],
    },
  };
}

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getArticleBySlug(slug);
  if (!article) {
    notFound();
  }

  const locale = await getServerLocale();
  const siteUrl = getSiteUrl();
  const canonicalUrl = `${siteUrl}/news/${article.slug}`;
  const all = getAllArticles();
  const related = all.filter((a) => a.slug !== article.slug).slice(0, 2);

  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: tLoc(article.title, locale),
    description: tLoc(article.excerpt, locale),
    image: `${siteUrl}${article.image}`,
    datePublished: article.publishedAt,
    author: {
      '@type': 'Person',
      name: article.author,
    },
    publisher: {
      '@type': 'Organization',
      name: 'AlKoorra',
      url: siteUrl,
    },
    mainEntityOfPage: canonicalUrl,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(articleJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <ArticleDetailView
        article={article}
        related={related}
        canonicalUrl={canonicalUrl}
      />
    </>
  );
}
