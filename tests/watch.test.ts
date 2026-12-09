import { describe, expect, it } from 'bun:test';
import {
  DEFAULT_WATCH_SERVER_URLS,
  evaluateWatchEmbedResponse,
  getWatchServers,
  isFramingBlockedByHeaders,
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

  it('detects 403/401/404+, X-Frame-Options, and CSP frame-ancestors restrictions', () => {
    expect(evaluateWatchEmbedResponse(403, new Headers())).toEqual({
      embeddable: false,
      reason: 'blocked_by_provider',
      status: 403,
    });
    expect(evaluateWatchEmbedResponse(404, new Headers())).toEqual({
      embeddable: false,
      reason: 'unreachable',
      status: 404,
    });
    expect(
      isFramingBlockedByHeaders(new Headers({ 'x-frame-options': 'SAMEORIGIN' })),
    ).toBe(true);
    expect(
      isFramingBlockedByHeaders(
        new Headers({ 'content-security-policy': "frame-ancestors 'none'" }),
      ),
    ).toBe(true);
    expect(
      isFramingBlockedByHeaders(
        new Headers({ 'content-security-policy': 'frame-ancestors https://other.example' }),
        'https://alkoorra.com',
      ),
    ).toBe(true);
    expect(
      evaluateWatchEmbedResponse(
        200,
        new Headers({ 'content-security-policy': 'frame-ancestors *' }),
      ),
    ).toEqual({
      embeddable: true,
      reason: 'ok',
      status: 200,
    });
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
