'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  MonitorPlay,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import type { WatchServer, WatchServerId } from '@/lib/config/watch';
import { tLoc } from '@/lib/utils';

type EmbedState = 'loading' | 'ready' | 'blocked' | 'unreachable';

interface WatchStatusResponse {
  ok: boolean;
  embeddable: boolean;
  status?: number;
  reason?: 'ok' | 'blocked_by_provider' | 'unreachable' | 'probe_skipped' | 'invalid_server';
}

export function WatchPlayerView({ servers }: { servers: WatchServer[] }) {
  const { locale, dir, dict } = useApp();
  const [selectedId, setSelectedId] = useState<WatchServerId>('1');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [embedState, setEmbedState] = useState<EmbedState>('loading');
  const [canRenderIframe, setCanRenderIframe] = useState(false);
  const [probeStatus, setProbeStatus] = useState<number | null>(null);

  const activeServer = servers.find((s) => s.id === selectedId) ?? servers[0];
  const alternateServer = servers.find((s) => s.id !== activeServer.id) ?? servers[0];
  const ArrowIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  useEffect(() => {
    if (!activeServer) return;

    const controller = new AbortController();
    let timeoutId: number | undefined;

    const rafId = window.requestAnimationFrame(() => {
      setEmbedState('loading');
      setCanRenderIframe(false);
      setProbeStatus(null);
    });

    timeoutId = window.setTimeout(() => {
      setCanRenderIframe(false);
      setEmbedState((prev) => (prev === 'loading' ? 'blocked' : prev));
    }, 12000);

    fetch(`/api/watch/status?server=${encodeURIComponent(activeServer.id)}`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then((res) => res.json() as Promise<WatchStatusResponse>)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (typeof data.status === 'number') {
          setProbeStatus(data.status);
        }
        if (!data.embeddable) {
          if (timeoutId !== undefined) window.clearTimeout(timeoutId);
          setCanRenderIframe(false);
          setEmbedState(data.reason === 'unreachable' ? 'unreachable' : 'blocked');
          return;
        }
        setCanRenderIframe(true);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        // If the status endpoint itself fails on the client, still attempt iframe load
        // while the 12s timeout guards against blank/hanging frames.
        setCanRenderIframe(true);
      });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [activeServer, reloadNonce]);

  const handleSelectServer = (id: WatchServerId) => {
    if (id === selectedId) {
      setReloadNonce((n) => n + 1);
      return;
    }
    setSelectedId(id);
    setReloadNonce((n) => n + 1);
  };

  const handleReload = () => {
    setReloadNonce((n) => n + 1);
  };

  const handleIframeLoad = () => {
    setEmbedState((prev) => (prev === 'blocked' || prev === 'unreachable' ? prev : 'ready'));
  };

  const handleIframeError = () => {
    setCanRenderIframe(false);
    setEmbedState('blocked');
  };

  const isFallbackVisible = embedState === 'blocked' || embedState === 'unreachable';

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <section className="rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] p-5 sm:p-7 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1A1A1A] dark:text-white text-balance">
              {dict.watch.title}
            </h1>
            <p className="text-sm leading-relaxed text-[#6B7280] dark:text-slate-400">
              {dict.watch.subtitle}
            </p>
          </div>
          <Link
            href="/#matches"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#242424] px-4 py-2.5 text-sm font-bold text-[#1A1A1A] dark:text-slate-100 hover:border-[#931800] hover:text-[#931800] dark:hover:text-[#ff6b4a] transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            <span>{dict.actions.backToMatches}</span>
            <ArrowIcon className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Main Player Surface */}
      <section className="rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] overflow-hidden shadow-xs">
        {/* Server Switcher & Controls Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#161616]">
          <div
            role="group"
            aria-label={dict.watch.activeLabel}
            className="flex flex-wrap items-center gap-2"
          >
            {servers.map((server) => {
              const isActive = server.id === activeServer.id;
              return (
                <button
                  key={server.id}
                  type="button"
                  onClick={() => handleSelectServer(server.id)}
                  aria-pressed={isActive}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#931800] text-white shadow-xs'
                      : 'border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1E1E1E] text-[#1A1A1A] dark:text-slate-200 hover:border-[#931800] hover:text-[#931800] dark:hover:text-[#ff6b4a]'
                  }`}
                >
                  <MonitorPlay className="h-4 w-4 shrink-0" />
                  <span>{server.id === '1' ? dict.watch.server1 : dict.watch.server2}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3">
            <span className="text-xs text-[#6B7280] dark:text-slate-400 truncate">
              {dict.watch.activeLabel} · {tLoc(activeServer.label, locale)}
            </span>
            <button
              type="button"
              onClick={handleReload}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1E1E1E] px-3.5 py-2 text-xs font-bold text-[#1A1A1A] dark:text-slate-200 hover:border-[#931800] hover:text-[#931800] dark:hover:text-[#ff6b4a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" />
              <span>{dict.watch.reload}</span>
            </button>
          </div>
        </div>

        {/* Responsive 16:9 Player Stage */}
        <div className="relative w-full aspect-video bg-[#0B0C10]">
          {canRenderIframe && !isFallbackVisible && (
            <iframe
              key={`${activeServer.id}-${reloadNonce}`}
              src={activeServer.url}
              title={`${dict.watch.title} - ${tLoc(activeServer.label, locale)}`}
              className="absolute inset-0 h-full w-full border-0"
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              referrerPolicy="no-referrer"
              loading="eager"
              onLoad={handleIframeLoad}
              onError={handleIframeError}
            />
          )}

          {embedState === 'loading' && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0B0C10]/90 px-4 text-center text-white">
              <Loader2 className="h-7 w-7 animate-spin text-[#ff6b4a]" />
              <p className="text-sm font-semibold text-slate-200">{dict.watch.loading}</p>
            </div>
          )}

          {isFallbackVisible && (
            <div
              role="alert"
              className="absolute inset-0 flex flex-col items-center justify-center bg-[#121318] px-5 py-6 text-center text-white"
            >
              <div className="mx-auto max-w-lg space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#931800]/20 text-[#ff6b4a]">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-base sm:text-lg font-extrabold text-white">
                    {dict.watch.blockedTitle}
                  </h2>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-300">
                    {embedState === 'unreachable'
                      ? dict.watch.unreachableBody
                      : dict.watch.blockedBody}
                  </p>
                  {probeStatus !== null && probeStatus >= 400 && (
                    <p dir="ltr" className="font-mono-nums text-xs text-slate-400">
                      HTTP {probeStatus}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  {alternateServer.id !== activeServer.id && (
                    <button
                      type="button"
                      onClick={() => handleSelectServer(alternateServer.id)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#931800] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#b32000] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <MonitorPlay className="h-4 w-4" />
                      <span>
                        {dict.watch.switchServer}{' '}
                        {alternateServer.id === '1' ? dict.watch.server1 : dict.watch.server2}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleReload}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 text-xs sm:text-sm font-bold text-slate-100 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>{dict.watch.reload}</span>
                  </button>

                  <a
                    href={activeServer.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-transparent px-4 py-2 text-xs sm:text-sm font-bold text-slate-200 hover:border-[#ff6b4a] hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>{dict.watch.openExternal}</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Helper Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 sm:px-5 py-3.5 border-t border-[#E5E7EB] dark:border-[#2E2E2E] text-xs text-[#6B7280] dark:text-slate-400">
          <p className="leading-relaxed">
            {tLoc(activeServer.description, locale)} · {dict.watch.authorizedNotice}
          </p>
          <div className="flex items-center gap-3 shrink-0">
            {!isFallbackVisible && (
              <button
                type="button"
                onClick={() => setEmbedState('blocked')}
                className="font-semibold text-[#931800] dark:text-[#ff6b4a] hover:underline whitespace-nowrap cursor-pointer"
              >
                {dict.watch.troubleshootAction}
              </button>
            )}
            <a
              href={activeServer.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#1A1A1A] dark:text-slate-200 hover:text-[#931800] dark:hover:text-[#ff6b4a] whitespace-nowrap"
            >
              <span>{dict.watch.openExternal}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
