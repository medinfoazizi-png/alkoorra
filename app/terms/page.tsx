import type { Metadata } from 'next';
import { getServerLocale } from '@/lib/i18n/server';
import { LegalPageShell, type LegalSection } from '@/components/legal/LegalPageShell';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  return {
    title: locale === 'ar' ? 'شروط الاستخدام — الكورة' : locale === 'fr' ? 'Conditions d’utilisation — AlKoorra' : 'Terms of Use — AlKoorra',
    description: 'Terms of use governing access to alkoorra.com.',
  };
}

const SECTIONS: LegalSection[] = [
  {
    heading: {
      ar: 'قبول الشروط',
      fr: 'Acceptation des conditions',
      en: 'Acceptance of Terms',
    },
    paragraphs: [
      {
        ar: 'باستخدامك لموقع الكورة (alkoorra.com)، فإنك توافق على الالتزام بشروط الاستخدام الموضحة هنا للاستخدام الشخصي وغير التجاري للمعلومات والإحصائيات الرياضية.',
        fr: 'En accédant à AlKoorra (alkoorra.com), vous acceptez les présentes conditions pour une consultation personnelle et non commerciale des résultats et articles sportifs.',
        en: 'By accessing AlKoorra (alkoorra.com), you agree to use our live scores, statistics, and editorial content for personal, non-commercial informational purposes.',
      },
    ],
  },
  {
    heading: {
      ar: 'الملكية الفكرية',
      fr: 'Propriété intellectuelle',
      en: 'Intellectual Property',
    },
    paragraphs: [
      {
        ar: 'جميع المقالات التحريرية والتصميمات البرمجية والشعارات الخاصة بموقع الكورة محمية بحقوق النشر، ولا يجوز إعادة نشرها دون إذن مسبق.',
        fr: 'Les articles éditoriaux, le design et les éléments de marque d’AlKoorra sont protégés par le droit d’auteur.',
        en: 'All editorial articles, code architecture, and AlKoorra brand assets are protected by applicable copyright laws.',
      },
    ],
  },
];

export default function TermsPage() {
  return (
    <LegalPageShell
      title={{ ar: 'شروط الاستخدام', fr: 'Conditions d’utilisation', en: 'Terms of Use' }}
      updatedAt="2026-11-29"
      sections={SECTIONS}
    />
  );
}
