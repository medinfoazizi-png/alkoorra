import type { MetadataRoute } from 'next';
import { getAllArticles } from '@/lib/data/articles';
import {
  getAllLeagues,
  getAllPlayers,
  getAllTeams,
  getMatchesByDate,
} from '@/lib/data/football-service';
import { getSiteUrl } from '@/lib/utils';
import { getMoroccoDateString, toMoroccoIsoWithOffset } from '@/lib/time';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const today = getMoroccoDateString();
  const nowMoroccoIso = toMoroccoIsoWithOffset(new Date());
  const { matches } = await getMatchesByDate(today);
  const articles = getAllArticles();
  const leagues = getAllLeagues();
  const teams = getAllTeams();
  const players = getAllPlayers();

  const staticRoutes = [
    '',
    '/watch',
    '/standings',
    '/news',
    '/about',
    '/contact',
    '/privacy',
    '/terms',
    '/cookies',
    '/disclaimer',
  ].map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: nowMoroccoIso,
    changeFrequency: 'daily' as const,
    priority: route === '' ? 1 : 0.8,
  }));

  const leagueRoutes = leagues.map((l) => ({
    url: `${siteUrl}/standings?league=${l.slug}`,
    lastModified: nowMoroccoIso,
    changeFrequency: 'hourly' as const,
    priority: 0.8,
  }));

  const matchRoutes = matches.map((m) => ({
    url: `${siteUrl}/matches/${m.id}`,
    lastModified: toMoroccoIsoWithOffset(m.kickoffIso),
    changeFrequency: 'always' as const,
    priority: 0.9,
  }));

  const articleRoutes = articles.map((a) => ({
    url: `${siteUrl}/news/${a.slug}`,
    lastModified: toMoroccoIsoWithOffset(a.publishedAt),
    changeFrequency: 'weekly' as const,
    priority: 0.85,
  }));

  const teamRoutes = teams.map((t) => ({
    url: `${siteUrl}/teams/${t.id}`,
    lastModified: nowMoroccoIso,
    changeFrequency: 'daily' as const,
    priority: 0.7,
  }));

  const playerRoutes = players.map((p) => ({
    url: `${siteUrl}/players/${p.id}`,
    lastModified: nowMoroccoIso,
    changeFrequency: 'weekly' as const,
    priority: 0.65,
  }));

  return [
    ...staticRoutes,
    ...leagueRoutes,
    ...matchRoutes,
    ...articleRoutes,
    ...teamRoutes,
    ...playerRoutes,
  ];
}
