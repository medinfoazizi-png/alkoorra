import type { Metadata } from 'next';
import { getServerLocale } from '@/lib/i18n/server';
import { LegalPageShell, type LegalSection } from '@/components/legal/LegalPageShell';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  return {
    title: locale === 'ar' ? 'سياسة الخصوصية — الكورة' : locale === 'fr' ? 'Politique de confidentialité — AlKoorra' : 'Privacy Policy — AlKoorra',
    description: 'Privacy policy and GDPR / Google AdSense data practices for alkoorra.com.',
  };
}

const SECTIONS: LegalSection[] = [
  {
    heading: {
      ar: 'جمع البيانات واستخدامها',
      fr: 'Collecte et utilisation des données',
      en: 'Information We Collect',
    },
    paragraphs: [
      {
        ar: 'يحفظ موقع الكورة تفضيلات اللغة والمظهر والفرق المفضلة محلياً في متصفحك عبر localStorage ولا يبيع بياناتك الشخصية لأي طرف ثالث. عند استخدام نموذج الاتصال، نستخدم الاسم والبريد الإلكتروني فقط للرد على رسالتك.',
        fr: 'AlKoorra enregistre vos préférences de langue, de thème et vos équipes favorites localement dans votre navigateur. Lorsque vous utilisez le formulaire de contact, vos informations servent uniquement à vous répondre.',
        en: 'AlKoorra stores language, theme, and followed team preferences locally in your browser. Information submitted through our contact form is used solely to respond to your inquiry.',
      },
    ],
  },
  {
    heading: {
      ar: 'الإعلانات وشركاء Google AdSense',
      fr: 'Publicité et Google AdSense',
      en: 'Advertising & Google AdSense',
    },
    paragraphs: [
      {
        ar: 'قد نستخدم خدمة Google AdSense لعرض إعلانات متوافقة مع اهتمامات الزوار بعد موافقتك عبر شريط الكوكيز. يمكنك إدارة تفضيلات الإعلانات المخصصة عبر إعدادات إعلانات Google في أي وقت.',
        fr: 'Nous pouvons diffuser des annonces via Google AdSense selon votre consentement aux cookies. Vous pouvez gérer vos préférences publicitaires à tout moment dans les paramètres des annonces Google.',
        en: 'We may display advertisements served by Google AdSense based on your cookie consent selection. You can manage personalized ad preferences at any time via Google Ads Settings.',
      },
    ],
  },
  {
    heading: {
      ar: 'حقوقك وفق اللائحة العامة لحماية البيانات (GDPR)',
      fr: 'Vos droits (RGPD)',
      en: 'Your Rights Under GDPR',
    },
    paragraphs: [
      {
        ar: 'يحق لك طلب الاطلاع على بياناتك التي أرسلتها عبر التواصل أو طلب حذفها بمراسلتنا على privacy@alkoorra.com.',
        fr: 'Vous disposez d’un droit d’accès, de rectification et de suppression de vos données en écrivant à privacy@alkoorra.com.',
        en: 'You may request access to or deletion of any personal information submitted via our contact channels by emailing privacy@alkoorra.com.',
      },
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalPageShell
      title={{ ar: 'سياسة الخصوصية', fr: 'Politique de confidentialité', en: 'Privacy Policy' }}
      updatedAt="2026-11-29"
      sections={SECTIONS}
    />
  );
}
