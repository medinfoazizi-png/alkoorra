import type { Metadata } from 'next';
import { getServerLocale } from '@/lib/i18n/server';
import { LegalPageShell, type LegalSection } from '@/components/legal/LegalPageShell';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  return {
    title: locale === 'ar' ? 'سياسة ملفات الارتباط — الكورة' : locale === 'fr' ? 'Politique de cookies — AlKoorra' : 'Cookie Policy — AlKoorra',
    description: 'Cookie usage and consent details for alkoorra.com.',
  };
}

const SECTIONS: LegalSection[] = [
  {
    heading: {
      ar: 'ملفات الارتباط الأساسية',
      fr: 'Cookies essentiels',
      en: 'Essential Cookies',
    },
    paragraphs: [
      {
        ar: 'نستخدم ملف ارتباط واحد لتخزين اللغة المختارة (العربية أو الفرنسية أو الإنجليزية) بالإضافة إلى التخزين المحلي لحفظ الوضع الليلي والفرق التي تتابعها.',
        fr: 'Nous utilisons un cookie essentiel pour mémoriser la langue choisie ainsi que le stockage local pour le thème et vos clubs favoris.',
        en: 'We use an essential preference cookie to remember your chosen language along with browser storage for dark/light theme and followed teams.',
      },
    ],
  },
  {
    heading: {
      ar: 'ملفات الارتباط الإعلانية والتحليلية',
      fr: 'Cookies analytiques et publicitaires',
      en: 'Analytics & Advertising Cookies',
    },
    paragraphs: [
      {
        ar: 'لا يتم تفعيل ملفات القياس أو الإعلانات غير الضرورية إلا عند موافقتك الصريحة عبر إشعار ملفات الارتباط.',
        fr: 'Les cookies analytiques et publicitaires optionnels ne sont activés qu’après votre consentement explicite.',
        en: 'Optional analytics and advertising cookies are only enabled if you explicitly accept them in our consent banner.',
      },
    ],
  },
];

export default function CookiesPage() {
  return (
    <LegalPageShell
      title={{ ar: 'سياسة ملفات الارتباط', fr: 'Politique de cookies', en: 'Cookie Policy' }}
      updatedAt="2026-11-29"
      sections={SECTIONS}
    />
  );
}
