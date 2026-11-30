import type { Metadata } from 'next';
import { getServerLocale } from '@/lib/i18n/server';
import { LegalPageShell, type LegalSection } from '@/components/legal/LegalPageShell';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  return {
    title: locale === 'ar' ? 'إخلاء المسؤولية — الكورة' : locale === 'fr' ? 'Avertissement — AlKoorra' : 'Disclaimer — AlKoorra',
    description: 'Data accuracy and no-video-streaming disclaimer for alkoorra.com.',
  };
}

const SECTIONS: LegalSection[] = [
  {
    heading: {
      ar: 'عدم بث مقاطع الفيديو المباشرة',
      fr: 'Absence de diffusion vidéo',
      en: 'No Live Video Streaming',
    },
    paragraphs: [
      {
        ar: 'موقع الكورة (alkoorra.com) يقدم نتائج المباريات النصية، الإحصائيات، الجداول، والأخبار الرياضية فقط. الموقع لا يبث ولا يستضيف ولا يوفّر روابط لأي بث فيديو مباشر أو مقرصن.',
        fr: 'AlKoorra (alkoorra.com) fournit exclusivement des scores en direct, statistiques, classements et articles éditoriaux. Aucun flux vidéo en direct ou lien vers des diffusions illégales n’est proposé.',
        en: 'AlKoorra (alkoorra.com) strictly provides text-based live scores, match statistics, league tables, and editorial news. We never embed, host, or link to live video streams.',
      },
    ],
  },
  {
    heading: {
      ar: 'دقة البيانات والعلامات التجارية',
      fr: 'Exactitude des données et marques',
      en: 'Data Accuracy & Trademarks',
    },
    paragraphs: [
      {
        ar: 'أسماء الأندية والبطولات الواردة في الموقع هي ملك لأصحابها وتُستخدم لأغراض التعريف الإخباري والإحصائي فقط.',
        fr: 'Les noms de clubs et de compétitions mentionnés appartiennent à leurs détenteurs respectifs et sont utilisés uniquement à titre d’information sportive.',
        en: 'Club and competition names remain the property of their respective owners and are used strictly for sports reporting and statistical reference.',
      },
    ],
  },
];

export default function DisclaimerPage() {
  return (
    <LegalPageShell
      title={{ ar: 'إخلاء المسؤولية', fr: 'Avertissement', en: 'Disclaimer' }}
      updatedAt="2026-11-29"
      sections={SECTIONS}
    />
  );
}
