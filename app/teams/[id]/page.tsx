import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTeamDetailResult } from '@/lib/data/football-service';
import { getServerLocale } from '@/lib/i18n/server';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getSiteUrl, sanitizeSlug, tLoc } from '@/lib/utils';
import { TeamDetailView } from '@/components/football/TeamDetailView';
import { EntityUnavailableCard } from '@/components/football/EntityUnavailableCard';
import { AdSlot } from '@/components/ads/AdSlot';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const data = await getTeamDetailResult(sanitizeSlug(id));
  const locale = await getServerLocale();

  if (data.status === 'not_found') return { title: 'Team Not Found' };
  if (!data.team) {
    const dict = getDictionary(locale);
    return { title: dict.matches.rateLimitedTitle };
  }

  const siteUrl = getSiteUrl();
  const name = tLoc(data.team.name, locale);
  const canonical = `${siteUrl}/teams/${data.team.id}`;

  return {
    title:
      locale === 'ar'
        ? `${name} — المباريات وتشكيلة الفريق`
        : `${name} — Squad & Fixtures`,
    description:
      locale === 'ar'
        ? `معلومات نادي ${name}، قائمة اللاعبين، والمباريات القادمة والنتائج على موقع الكورة.`
        : `Club overview, squad list, and match schedule for ${name} on AlKoorra.`,
    alternates: { canonical },
  };
}

export default async function TeamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getTeamDetailResult(sanitizeSlug(id));
  if (data.status === 'not_found') notFound();

  return (
    <div className="space-y-6">
      <AdSlot variant="header" />
      {data.team ? (
        <TeamDetailView
          team={data.team}
          squad={data.squad}
          matches={data.matches}
          delayed={data.delayed}
          rateLimited={data.rateLimited}
        />
      ) : (
        <EntityUnavailableCard rateLimited={data.rateLimited} />
      )}
      <AdSlot variant="footer" />
    </div>
  );
}
