import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTeamById } from '@/lib/data/football-service';
import { getServerLocale } from '@/lib/i18n/server';
import { getSiteUrl, sanitizeSlug, tLoc } from '@/lib/utils';
import { TeamDetailView } from '@/components/football/TeamDetailView';
import { AdSlot } from '@/components/ads/AdSlot';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const data = await getTeamById(sanitizeSlug(id));
  if (!data) return { title: 'Team Not Found' };

  const locale = await getServerLocale();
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
  const data = await getTeamById(sanitizeSlug(id));
  if (!data) notFound();

  return (
    <div className="space-y-6">
      <AdSlot variant="header" />
      <TeamDetailView
        team={data.team}
        squad={data.squad}
        matches={data.matches}
      />
      <AdSlot variant="footer" />
    </div>
  );
}
