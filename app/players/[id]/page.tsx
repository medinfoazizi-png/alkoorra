import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPlayerById } from '@/lib/data/football-service';
import { getServerLocale } from '@/lib/i18n/server';
import { getSiteUrl, sanitizeSlug, tLoc } from '@/lib/utils';
import { PlayerDetailView } from '@/components/football/PlayerDetailView';
import { AdSlot } from '@/components/ads/AdSlot';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const data = await getPlayerById(sanitizeSlug(id));
  if (!data) return { title: 'Player Not Found' };

  const locale = await getServerLocale();
  const siteUrl = getSiteUrl();
  const name = tLoc(data.player.name, locale);
  const canonical = `${siteUrl}/players/${data.player.id}`;

  return {
    title:
      locale === 'ar'
        ? `${name} — الإحصائيات ومعلومات اللاعب`
        : `${name} — Player Profile & Season Stats`,
    description: tLoc(data.player.bio, locale),
    alternates: { canonical },
  };
}

export default async function PlayerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getPlayerById(sanitizeSlug(id));
  if (!data) notFound();

  return (
    <div className="space-y-6">
      <AdSlot variant="header" />
      <PlayerDetailView
        player={data.player}
        team={data.team}
        recentMatches={data.recentMatches}
      />
      <AdSlot variant="footer" />
    </div>
  );
}
