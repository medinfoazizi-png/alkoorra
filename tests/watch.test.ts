import { describe, expect, it } from 'bun:test';
import {
  DEFAULT_WATCH_SERVER_URLS,
  getWatchServers,
  sanitizeApprovedEmbedUrl,
} from '../lib/config/watch';
import { dictionaries } from '../lib/i18n/dictionaries';

describe('Watch player configuration', () => {
  it('configures Server 1 with the approved default URL and valid Server 2 URL', () => {
    const servers = getWatchServers();
    expect(servers).toHaveLength(2);
    expect(servers[0].id).toBe('1');
    expect(servers[0].url).toBe('https://1.shootinggames1.com/albaplayer/bein-sports-hd-3/?serv=0');
    expect(servers[1].id).toBe('2');
    expect(servers[1].url.startsWith('https://')).toBe(true);
  });

  it('rejects unsafe, non-HTTPS, private, or unapproved embed URLs', () => {
    const fallback = DEFAULT_WATCH_SERVER_URLS['1'];
    expect(sanitizeApprovedEmbedUrl('http://1.shootinggames1.com/embed', fallback)).toBe(fallback);
    expect(sanitizeApprovedEmbedUrl('javascript:alert(1)', fallback)).toBe(fallback);
    expect(sanitizeApprovedEmbedUrl('https://localhost/embed', fallback)).toBe(fallback);
    expect(sanitizeApprovedEmbedUrl('https://127.0.0.1/embed', fallback)).toBe(fallback);
    expect(
      sanitizeApprovedEmbedUrl('https://untrusted.example.com/embed', fallback, ['1.shootinggames1.com']),
    ).toBe(fallback);
    expect(
      sanitizeApprovedEmbedUrl(
        'https://partner.example.com/player/1',
        fallback,
        ['1.shootinggames1.com', 'partner.example.com'],
      ),
    ).toBe('https://partner.example.com/player/1');
  });

  it('uses مشاهدة المباريات as Arabic title and contains no Arabic-Indic digits', () => {
    expect(dictionaries.ar.watch.title).toBe('مشاهدة المباريات');
    const serialized = JSON.stringify({
      ar: dictionaries.ar.watch,
      fr: dictionaries.fr.watch,
      en: dictionaries.en.watch,
      servers: getWatchServers(),
    });
    expect(/[\u0660-\u0669]/.test(serialized)).toBe(false);
  });
});
