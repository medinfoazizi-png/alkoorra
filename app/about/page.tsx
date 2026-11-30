import type { Metadata } from 'next';
import { getServerLocale } from '@/lib/i18n/server';
import { LegalPageShell, type LegalSection } from '@/components/legal/LegalPageShell';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  return {
    title: locale === 'ar' ? 'من نحن — الكورة' : locale === 'fr' ? 'À propos — AlKoorra' : 'About Us — AlKoorra',
    description:
      locale === 'ar'
        ? 'تعرف على منصة الكورة (alkoorra.com) ورسالتنا في تقديم نتائج المباريات المباشرة والتحليلات الكروية.'
        : 'Learn about AlKoorra (alkoorra.com), our editorial mission, and live football coverage.',
  };
}

const SECTIONS: LegalSection[] = [
  {
    heading: {
      ar: 'رسالتنا في الكورة',
      fr: 'Notre mission',
      en: 'Our Mission',
    },
    paragraphs: [
      {
        ar: 'الكورة (alkoorra.com) منصة رياضية مستقلة متخصصة في تغطية كرة القدم المغربية، الأفريقية، والأوروبية بسرعة وموثوقية. نوفر للمشجعين نتائج المباريات المباشرة، الإحصائيات التفصيلية، جداول الترتيب، والمقالات التكتيكية باللغات العربية والفرنسية والإنجليزية.',
        fr: 'AlKoorra (alkoorra.com) est un média sportif indépendant dédié au football marocain, africain et européen. Nous proposons les scores en direct, les classements, les statistiques détaillées et des analyses tactiques en arabe, français et anglais.',
        en: 'AlKoorra (alkoorra.com) is an independent football publication covering Moroccan, African, and European football with real-time scores, standings, match statistics, and tactical reporting in Arabic, French, and English.',
      },
    ],
  },
  {
    heading: {
      ar: 'الشفافية التحريرية والبيانات',
      fr: 'Transparence éditoriale et données',
      en: 'Editorial Standards & Data Integrity',
    },
    paragraphs: [
      {
        ar: 'تعتمد منصة الكورة على مزودي بيانات رسميين ومراجعات تحريرية مستمرة لضمان دقة مواعيد المباريات والنتائج. كما نلتزم باحترام حقوق البث الفكري ولا نستضيف أو نربط أي بث فيديو غير مرخص.',
        fr: 'AlKoorra s’appuie sur des fournisseurs de données sportives agréés et un travail rédactionnel rigoureux. Conformément au droit d’auteur, aucun flux vidéo non autorisé n’est hébergé ou relayé.',
        en: 'AlKoorra relies on licensed sports data providers and dedicated editorial oversight. We strictly respect broadcast rights and do not host or link to any unauthorized video streams.',
      },
    ],
  },
];

export default function AboutPage() {
  return (
    <LegalPageShell
      title={{ ar: 'من نحن', fr: 'À propos d’AlKoorra', en: 'About AlKoorra' }}
      updatedAt="2026-11-29"
      sections={SECTIONS}
    />
  );
}
