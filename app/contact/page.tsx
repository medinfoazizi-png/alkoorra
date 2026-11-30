import type { Metadata } from 'next';
import { getServerLocale } from '@/lib/i18n/server';
import { LegalPageShell, type LegalSection } from '@/components/legal/LegalPageShell';
import { ContactForm } from '@/components/legal/ContactForm';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  return {
    title: locale === 'ar' ? 'اتصل بنا — الكورة' : locale === 'fr' ? 'Contact — AlKoorra' : 'Contact Us — AlKoorra',
    description:
      locale === 'ar'
        ? 'تواصل مع فريق تحرير الكورة (alkoorra.com) للاستفسارات أو الشراكات أو تصحيح البيانات.'
        : 'Contact the AlKoorra editorial team for inquiries, partnerships, or data corrections.',
  };
}

const SECTIONS: LegalSection[] = [
  {
    heading: {
      ar: 'معلومات التواصل',
      fr: 'Coordonnées',
      en: 'Get in Touch',
    },
    paragraphs: [
      {
        ar: 'يسعدنا تواصلكم معنا عبر النموذج أدناه أو عبر البريد الإلكتروني الرسمي: contact@alkoorra.com. نرد عادة خلال 24 إلى 48 ساعة عمل.',
        fr: 'Vous pouvez nous contacter via le formulaire ci-dessous ou par e-mail à contact@alkoorra.com. Notre équipe répond généralement sous 24 à 48 heures ouvrées.',
        en: 'Reach our editorial and support desk using the form below or via email at contact@alkoorra.com. We typically reply within 24 to 48 business hours.',
      },
    ],
  },
];

export default function ContactPage() {
  return (
    <LegalPageShell
      title={{ ar: 'اتصل بنا', fr: 'Contactez-nous', en: 'Contact Us' }}
      updatedAt="2026-11-29"
      sections={SECTIONS}
    >
      <ContactForm />
    </LegalPageShell>
  );
}
