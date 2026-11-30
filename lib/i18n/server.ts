import { cookies } from 'next/headers';
import type { Locale } from '@/lib/types';

export const LOCALE_COOKIE = 'alkoorra_locale';

export async function getServerLocale(): Promise<Locale> {
  const store = await cookies();
  const raw = store.get(LOCALE_COOKIE)?.value;
  if (raw === 'fr' || raw === 'en' || raw === 'ar') {
    return raw;
  }
  return 'ar';
}
