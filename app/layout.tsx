import type { Metadata, Viewport } from 'next';
import { Cairo, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import Script from 'next/script';
import { getServerLocale } from '@/lib/i18n/server';
import { getAdsenseClient, getSiteUrl } from '@/lib/utils';
import { AppProvider } from '@/components/providers/AppProvider';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { CookieBanner } from '@/components/layout/CookieBanner';
import { SearchModal } from '@/components/football/SearchModal';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['400', '600', '700', '800'],
  variable: '--font-cairo',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '700'],
  variable: '--font-mono',
  display: 'swap',
});

const siteUrl = getSiteUrl();
const adsenseClient = getAdsenseClient();

export const viewport: Viewport = {
  themeColor: '#931800',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'الكورة | AlKoorra — مباريات اليوم والنتائج المباشرة',
    template: '%s | AlKoorra',
  },
  description:
    'موقع الكورة (alkoorra.com) لمتابعة مباريات اليوم والنتائج المباشرة، القنوات الناقلة والمعلقين، جداول الترتيب، وأخبار كرة القدم.',
  alternates: {
    canonical: siteUrl,
    languages: {
      ar: siteUrl,
      fr: `${siteUrl}?lang=fr`,
      en: `${siteUrl}?lang=en`,
    },
  },
  openGraph: {
    type: 'website',
    siteName: 'AlKoorra',
    title: 'الكورة | AlKoorra — مباريات اليوم والنتائج المباشرة',
    description:
      'تابع نتائج مباريات اليوم مباشرة، القنوات الناقلة، إحصائيات الفرق واللاعبين، وجداول الترتيب على alkoorra.com.',
    url: siteUrl,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'الكورة | AlKoorra — مباريات اليوم والنتائج المباشرة',
    description:
      'نتائج المباريات المباشرة، الترتيب، وأخبار كرة القدم باللغة العربية والفرنسية والإنجليزية.',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'AlKoorra',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/apple-touch-icon.png',
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getServerLocale();
  const dir = locale === 'ar' ? 'rtl' : 'ltr';

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${cairo.variable} ${jakarta.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <body
        className="min-h-screen bg-[#F5F5F5] dark:bg-[#121212] text-[#1A1A1A] dark:text-slate-100 antialiased"
        suppressHydrationWarning
      >
        {adsenseClient && (
          <Script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`}
            crossOrigin="anonymous"
            strategy="afterInteractive"
          />
        )}
        <AppProvider initialLocale={locale}>
          <div className="flex min-h-screen flex-col">
            <SiteHeader />
            <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-5 sm:py-8">
              {children}
            </main>
            <SiteFooter />
          </div>
          <SearchModal />
          <CookieBanner />
        </AppProvider>
      </body>
    </html>
  );
}
