import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPlayerDetailResult } from '@/lib/data/football-service';
import { getServerLocale } from '@/lib/i18n/server';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getSiteUrl, sanitizeSlug, tLoc } from '@/lib/utils';
import { PlayerDetailView } from '@/components/football/PlayerDetailView';
import { EntityUnavailableCard } from '@/components/football/EntityUnavailableCard';
import { AdSlot } from '@/components/ads/AdSlot';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const data = await getPlayerDetailResult(sanitizeSlug(id));
  const locale = await getServerLocale();

  if (data.status === 'not_found') return { title: 'Player Not Found' };
  if (!data.player) {
    const dict = getDictionary(locale);
    return { title: dict.matches.rateLimitedTitle };
  }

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
  const data = await getPlayerDetailResult(sanitizeSlug(id));
  if (data.status === 'not_found') notFound();

  return (
    <div className="space-y-6">
      <AdSlot variant="header" />
      {data.player ? (
        <PlayerDetailView
          player={data.player}
          team={data.team}
          recentMatches={data.recentMatches}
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
