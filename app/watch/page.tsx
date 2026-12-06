import type { Metadata } from 'next';
import { getWatchServers } from '@/lib/config/watch';
import { getServerLocale } from '@/lib/i18n/server';
import { getSiteUrl } from '@/lib/utils';
import { AdSlot } from '@/components/ads/AdSlot';
import { WatchPlayerView } from '@/components/watch/WatchPlayerView';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const siteUrl = getSiteUrl();

  const titles = {
    ar: 'مشاهدة المباريات — الكورة',
    fr: 'Regarder les matchs — AlKoorra',
    en: 'Watch Matches — AlKoorra',
  };

  const descriptions = {
    ar: 'صفحة مشاهدة المباريات على موقع الكورة عبر مشغل خارجي معتمد متجاوب مع الجوال والكمبيوتر مع سيرفر 1 وسيرفر 2.',
    fr: 'Regardez les matchs sur AlKoorra via un lecteur externe autorisé compatible mobile et ordinateur avec Serveur 1 et Serveur 2.',
    en: 'Watch matches on AlKoorra with a responsive 16:9 authorized external player and Server 1 / Server 2 controls.',
  };

  const canonical = `${siteUrl}/watch`;

  return {
    title: titles[locale],
    description: descriptions[locale],
    alternates: {
      canonical,
      languages: {
        ar: canonical,
        fr: `${canonical}?lang=fr`,
        en: `${canonical}?lang=en`,
      },
    },
    openGraph: {
      title: titles[locale],
      description: descriptions[locale],
      url: canonical,
      type: 'website',
    },
  };
}

export default function WatchPage() {
  const servers = getWatchServers();

  return (
    <div className="space-y-6">
      <AdSlot variant="header" />
      <WatchPlayerView servers={servers} />
      <AdSlot variant="footer" />
    </div>
  );
}
