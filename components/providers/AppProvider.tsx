'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import type { Locale } from '@/lib/types';
import { getDictionary, type Dictionary } from '@/lib/i18n/dictionaries';

type Theme = 'light' | 'dark';
type CookieChoice = 'accepted' | 'rejected' | null;

interface AppContextValue {
  locale: Locale;
  dir: 'rtl' | 'ltr';
  dict: Dictionary;
  setLocale: (next: Locale) => void;
  theme: Theme;
  toggleTheme: () => void;
  favorites: string[];
  toggleFavorite: (teamId: string) => void;
  isFavorite: (teamId: string) => boolean;
  cookieConsent: CookieChoice;
  setCookieConsent: (choice: 'accepted' | 'rejected') => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

const FAVORITES_KEY = 'alkoorra_favorites';
const THEME_KEY = 'alkoorra_theme';
const LOCALE_KEY = 'alkoorra_locale';
const COOKIE_KEY = 'alkoorra_cookie_consent';

export function AppProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [theme, setTheme] = useState<Theme>('light');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [cookieConsent, setCookieConsentState] = useState<CookieChoice>('accepted');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Hydrate client preferences once on mount
  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      try {
        const savedTheme = localStorage.getItem(THEME_KEY);
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const resolvedTheme: Theme =
          savedTheme === 'dark' || (!savedTheme && prefersDark) ? 'dark' : 'light';
        setTheme(resolvedTheme);
        document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');

        const savedFavs = localStorage.getItem(FAVORITES_KEY);
        if (savedFavs) {
          const parsed = JSON.parse(savedFavs);
          if (Array.isArray(parsed)) {
            setFavorites(parsed.filter((x): x is string => typeof x === 'string'));
          }
        }

        const savedConsent = localStorage.getItem(COOKIE_KEY);
        if (savedConsent === 'accepted' || savedConsent === 'rejected') {
          setCookieConsentState(savedConsent);
        } else {
          setCookieConsentState(null);
        }

        const savedLocale = localStorage.getItem(LOCALE_KEY);
        if (savedLocale === 'ar' || savedLocale === 'fr' || savedLocale === 'en') {
          document.documentElement.lang = savedLocale;
          document.documentElement.dir = savedLocale === 'ar' ? 'rtl' : 'ltr';
          if (savedLocale !== initialLocale) {
            setLocaleState(savedLocale);
            document.cookie = `${LOCALE_KEY}=${savedLocale}; path=/; max-age=31536000; SameSite=Lax`;
          }
        }
      } catch {
        // Ignore storage errors in restricted environments
      }
    });

    // Register service worker only in production; in development clear stale SW caches
    if ('serviceWorker' in navigator) {
      if (process.env.NODE_ENV === 'production') {
        navigator.serviceWorker.register('/sw.js').catch(() => undefined);
      } else {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => undefined);
        if ('caches' in window) {
          caches
            .keys()
            .then((keys) =>
              Promise.all(
                keys
                  .filter((k) => k.startsWith('alkoorra-'))
                  .map((k) => caches.delete(k))
              )
            )
            .catch(() => undefined);
        }
      }
    }

    return () => window.cancelAnimationFrame(frameId);
  }, [initialLocale]);

  const setLocale = useCallback(
    (next: Locale) => {
      setLocaleState(next);
      const dir = next === 'ar' ? 'rtl' : 'ltr';
      document.documentElement.lang = next;
      document.documentElement.dir = dir;
      try {
        localStorage.setItem(LOCALE_KEY, next);
      } catch {
        // ignore
      }
      document.cookie = `${LOCALE_KEY}=${next}; path=/; max-age=31536000; SameSite=Lax`;
      router.refresh();
    },
    [router]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: Theme = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const toggleFavorite = useCallback((teamId: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(teamId);
      const next = exists ? prev.filter((id) => id !== teamId) : [...prev, teamId];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const isFavorite = useCallback(
    (teamId: string) => favorites.includes(teamId),
    [favorites]
  );

  const setCookieConsent = useCallback((choice: 'accepted' | 'rejected') => {
    setCookieConsentState(choice);
    try {
      localStorage.setItem(COOKIE_KEY, choice);
    } catch {
      // ignore
    }
  }, []);

  const dir: 'rtl' | 'ltr' = locale === 'ar' ? 'rtl' : 'ltr';
  const dict = useMemo(() => getDictionary(locale), [locale]);

  const value = useMemo<AppContextValue>(
    () => ({
      locale,
      dir,
      dict,
      setLocale,
      theme,
      toggleTheme,
      favorites,
      toggleFavorite,
      isFavorite,
      cookieConsent,
      setCookieConsent,
      isSearchOpen,
      setIsSearchOpen,
    }),
    [
      locale,
      dir,
      dict,
      setLocale,
      theme,
      toggleTheme,
      favorites,
      toggleFavorite,
      isFavorite,
      cookieConsent,
      setCookieConsent,
      isSearchOpen,
      setIsSearchOpen,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
