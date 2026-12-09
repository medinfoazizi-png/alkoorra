import type { LocalizedString } from '@/lib/types';

export type WatchServerId = '1' | '2';

export interface WatchServer {
  id: WatchServerId;
  label: LocalizedString;
  shortLabel: LocalizedString;
  description: LocalizedString;
  url: string;
}

export const DEFAULT_APPROVED_WATCH_HOST = '1.shootinggames1.com';

export const DEFAULT_WATCH_SERVER_URLS: Record<WatchServerId, string> = {
  '1': 'https://1.shootinggames1.com/albaplayer/bein-sports-hd-3/?serv=0',
  '2': 'https://1.shootinggames1.com/albaplayer/bein-sports-hd-3/?serv=1',
};

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (/^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) {
    return true;
  }
  const match172 = /^172\.(\d{1,3})\./.exec(host);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) {
      return true;
    }
  }
  return false;
}

export function getApprovedWatchHosts(): string[] {
  const configured = (process.env.NEXT_PUBLIC_WATCH_ALLOWED_HOSTS || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  return Array.from(new Set([DEFAULT_APPROVED_WATCH_HOST, ...configured]));
}

export function sanitizeApprovedEmbedUrl(
  rawUrl: string | undefined | null,
  fallbackUrl: string,
  allowedHosts?: string[],
): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return fallbackUrl;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return fallbackUrl;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (!hostname || isPrivateOrLoopbackHost(hostname)) {
      return fallbackUrl;
    }
    if (allowedHosts && allowedHosts.length > 0) {
      const isAllowedHost = allowedHosts.some(
        (allowed) => hostname === allowed || hostname.endsWith(`.${allowed}`),
      );
      if (!isAllowedHost) {
        return fallbackUrl;
      }
    }
    return parsed.toString();
  } catch {
    return fallbackUrl;
  }
}

export function getWatchServers(): WatchServer[] {
  const explicitAllowlist = (process.env.NEXT_PUBLIC_WATCH_ALLOWED_HOSTS || '').trim()
    ? getApprovedWatchHosts()
    : undefined;

  const server1Url = sanitizeApprovedEmbedUrl(
    process.env.NEXT_PUBLIC_WATCH_SERVER_1_URL,
    DEFAULT_WATCH_SERVER_URLS['1'],
    explicitAllowlist,
  );
  const server2Url = sanitizeApprovedEmbedUrl(
    process.env.NEXT_PUBLIC_WATCH_SERVER_2_URL,
    DEFAULT_WATCH_SERVER_URLS['2'],
    explicitAllowlist,
  );

  return [
    {
      id: '1',
      label: {
        ar: 'السيرفر 1',
        fr: 'Serveur 1',
        en: 'Server 1',
      },
      shortLabel: {
        ar: 'سيرفر 1 — البث الرئيسي',
        fr: 'Serveur 1 — Principal',
        en: 'Server 1 — Primary',
      },
      description: {
        ar: 'المشغل المعتمد الأول للبث بجودة متكيفة',
        fr: 'Lecteur externe autorisé principal',
        en: 'Primary authorized external embed player',
      },
      url: server1Url,
    },
    {
      id: '2',
      label: {
        ar: 'السيرفر 2',
        fr: 'Serveur 2',
        en: 'Server 2',
      },
      shortLabel: {
        ar: 'سيرفر 2 — البث البديل',
        fr: 'Serveur 2 — Alternatif',
        en: 'Server 2 — Backup',
      },
      description: {
        ar: 'مشغل احتياطي معتمد في حال تعذر السيرفر الأول',
        fr: 'Lecteur alternatif autorisé en cas de coupure',
        en: 'Backup authorized external embed player',
      },
      url: server2Url,
    },
  ];
}

export function getWatchServerById(id: string | null | undefined): WatchServer | null {
  if (id !== '1' && id !== '2') {
    return null;
  }
  return getWatchServers().find((server) => server.id === id) ?? null;
}

export interface WatchEmbedProbeResult {
  embeddable: boolean;
  reason: 'ok' | 'blocked_by_provider' | 'unreachable';
  status: number;
}

export function isFramingBlockedByHeaders(
  headers: Headers,
  requestOrigin?: string | null,
): boolean {
  const xFrameOptions = headers.get('x-frame-options')?.toLowerCase().trim() || '';
  if (
    xFrameOptions.includes('deny') ||
    xFrameOptions.includes('sameorigin') ||
    xFrameOptions.includes('allow-from')
  ) {
    return true;
  }

  const csp = headers.get('content-security-policy') || '';
  const frameAncestorsMatch = /frame-ancestors\s+([^;]+)/i.exec(csp);
  if (frameAncestorsMatch) {
    const sources = frameAncestorsMatch[1]
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    if (sources.length === 0 || sources.includes("'none'")) {
      return true;
    }

    const allowsWildcard = sources.includes('*') || sources.includes('https:');
    if (allowsWildcard) {
      return false;
    }

    const normalizedOrigin = requestOrigin?.toLowerCase().replace(/\/$/, '') || '';
    const allowsRequestOrigin =
      Boolean(normalizedOrigin) &&
      sources.some((src) => src.replace(/\/$/, '') === normalizedOrigin);

    if (!allowsRequestOrigin) {
      return true;
    }
  }

  return false;
}

export function evaluateWatchEmbedResponse(
  status: number,
  headers: Headers,
  requestOrigin?: string | null,
): WatchEmbedProbeResult {
  if (isFramingBlockedByHeaders(headers, requestOrigin)) {
    return {
      embeddable: false,
      reason: 'blocked_by_provider',
      status,
    };
  }

  if (status === 401 || status === 403 || status === 451) {
    return {
      embeddable: false,
      reason: 'blocked_by_provider',
      status,
    };
  }

  if (status >= 400) {
    return {
      embeddable: false,
      reason: 'unreachable',
      status,
    };
  }

  return {
    embeddable: true,
    reason: 'ok',
    status,
  };
}
