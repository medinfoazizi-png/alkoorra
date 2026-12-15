import type { Locale, LocalizedString } from '../types';

const TEAM_NAME_AR_ENTRIES: Array<[string, string]> = [
  // La Liga
  ['barcelona', 'برشلونة'],
  ['fc barcelona', 'برشلونة'],
  ['real madrid', 'ريال مدريد'],
  ['girona', 'جيرونا'],
  ['girona fc', 'جيرونا'],
  ['atletico madrid', 'أتلتيكو مدريد'],
  ['atlético madrid', 'أتلتيكو مدريد'],
  ['athletic club', 'أتلتيك بلباو'],
  ['athletic bilbao', 'أتلتيك بلباو'],
  ['real sociedad', 'ريال سوسيداد'],
  ['real betis', 'ريال بيتيس'],
  ['villarreal', 'فياريال'],
  ['villarreal cf', 'فياريال'],
  ['sevilla', 'إشبيلية'],
  ['sevilla fc', 'إشبيلية'],
  ['valencia', 'فالنسيا'],
  ['valencia cf', 'فالنسيا'],
  ['osasuna', 'أوساسونا'],
  ['celta vigo', 'سيلتا فيغو'],
  ['mallorca', 'مايوركا'],
  ['rcd mallorca', 'مايوركا'],
  ['rayo vallecano', 'رايو فاليكانو'],
  ['getafe', 'خيتافي'],
  ['alaves', 'ديبورتيفو ألافيس'],
  ['deportivo alaves', 'ديبورتيفو ألافيس'],
  ['deportivo', 'ديبورتيفو'],
  ['deportivo la coruna', 'ديبورتيفو لاكورونيا'],
  ['deportivo la coruña', 'ديبورتيفو لاكورونيا'],
  ['espanyol', 'إسبانيول'],
  ['las palmas', 'لاس بالماس'],
  ['leganes', 'ليغانيس'],
  ['valladolid', 'بلد الوليد'],
  ['real valladolid', 'بلد الوليد'],
  ['elche', 'إلتشي'],
  ['levante', 'ليفانتي'],
  ['real oviedo', 'ريال أوفييدو'],
  ['almeria', 'ألميريا'],
  ['cadiz', 'قادش'],
  ['granada', 'غرناطة'],

  // Premier League
  ['liverpool', 'ليفربول'],
  ['arsenal', 'أرسنال'],
  ['manchester city', 'مانشستر سيتي'],
  ['manchester united', 'مانشستر يونايتد'],
  ['chelsea', 'تشيلسي'],
  ['tottenham', 'توتنهام هوتسبير'],
  ['tottenham hotspur', 'توتنهام هوتسبير'],
  ['newcastle', 'نيوكاسل يونايتد'],
  ['newcastle united', 'نيوكاسل يونايتد'],
  ['aston villa', 'أستون فيلا'],
  ['brighton', 'برايتون'],
  ['brighton & hove albion', 'برايتون'],
  ['west ham', 'وست هام يونايتد'],
  ['west ham united', 'وست هام يونايتد'],
  ['fulham', 'فولهام'],
  ['bournemouth', 'بورنموث'],
  ['afc bournemouth', 'بورنموث'],
  ['brentford', 'برينتفورد'],
  ['crystal palace', 'كريستال بالاس'],
  ['everton', 'إيفرتون'],
  ['nottingham forest', 'نوتينغهام فورست'],
  ['wolves', 'وولفرهامبتون'],
  ['wolverhampton', 'وولفرهامبتون'],
  ['wolverhampton wanderers', 'وولفرهامبتون'],
  ['leicester', 'ليستر سيتي'],
  ['leicester city', 'ليستر سيتي'],
  ['southampton', 'ساوثهامبتون'],
  ['ipswich', 'إيبسويتش تاون'],
  ['ipswich town', 'إيبسويتش تاون'],
  ['leeds', 'ليدز يونايتد'],
  ['leeds united', 'ليدز يونايتد'],
  ['hull city', 'هال سيتي'],
  ['sunderland', 'سندرلاند'],
  ['burnley', 'بيرنلي'],
  ['sheffield united', 'شيفيلد يونايتد'],
  ['luton town', 'لوتون تاون'],
  ['coventry city', 'كوفنتري سيتي'],

  // Serie A
  ['inter', 'إنتر ميلان'],
  ['inter milan', 'إنتر ميلان'],
  ['ac milan', 'إيه سي ميلان'],
  ['milan', 'إيه سي ميلان'],
  ['juventus', 'يوفنتوس'],
  ['napoli', 'نابولي'],
  ['ssc napoli', 'نابولي'],
  ['atalanta', 'أتالانتا'],
  ['as roma', 'روما'],
  ['roma', 'روما'],
  ['lazio', 'لاتسيو'],
  ['ss lazio', 'لاتسيو'],
  ['fiorentina', 'فيورنتينا'],
  ['bologna', 'بولونيا'],
  ['torino', 'تورينو'],
  ['udinese', 'أودينيزي'],
  ['genoa', 'جنوى'],
  ['como', 'كومو'],
  ['parma', 'بارما'],
  ['cagliari', 'كالياري'],
  ['verona', 'هيلاس فيرونا'],
  ['hellas verona', 'هيلاس فيرونا'],
  ['empoli', 'إمبولي'],
  ['lecce', 'ليتشي'],
  ['monza', 'مونزا'],
  ['venezia', 'فينيزيا'],
  ['pisa', 'بيزا'],
  ['sassuolo', 'ساسولو'],
  ['cremonese', 'كريمونيزي'],

  // Bundesliga
  ['bayern munich', 'بايرن ميونخ'],
  ['bayern munchen', 'بايرن ميونخ'],
  ['fc bayern munchen', 'بايرن ميونخ'],
  ['borussia dortmund', 'بوروسيا دورتموند'],
  ['bayer leverkusen', 'باير ليفركوزن'],
  ['rb leipzig', 'آر بي لايبزيغ'],
  ['eintracht frankfurt', 'آينتراخت فرانكفورت'],
  ['vfb stuttgart', 'شتوتغارت'],
  ['stuttgart', 'شتوتغارت'],
  ['sc freiburg', 'فرايبورغ'],
  ['freiburg', 'فرايبورغ'],
  ['wolfsburg', 'فولفسبورغ'],
  ['vfl wolfsburg', 'فولفسبورغ'],
  ['werder bremen', 'فيردر بريمن'],
  ['borussia monchengladbach', 'بوروسيا مونشنغلادباخ'],
  ['union berlin', 'يونيون برلين'],
  ['hoffenheim', 'هوفنهايم'],
  ['1899 hoffenheim', 'هوفنهايم'],
  ['mainz 05', 'ماينتس'],
  ['fsv mainz 05', 'ماينتس'],
  ['augsburg', 'أوغسبورغ'],
  ['fc augsburg', 'أوغسبورغ'],

  // Ligue 1
  ['paris saint germain', 'باريس سان جيرمان'],
  ['paris saint-germain', 'باريس سان جيرمان'],
  ['psg', 'باريس سان جيرمان'],
  ['marseille', 'أولمبيك مرسيليا'],
  ['olympique marseille', 'أولمبيك مرسيليا'],
  ['monaco', 'موناكو'],
  ['as monaco', 'موناكو'],
  ['lille', 'ليل'],
  ['losc lille', 'ليل'],
  ['lyon', 'أولمبيك ليون'],
  ['olympique lyonnais', 'أولمبيك ليون'],
  ['nice', 'نيس'],
  ['ogc nice', 'نيس'],
  ['lens', 'لانس'],
  ['rc lens', 'لانس'],
  ['rennes', 'ستاد رين'],
  ['stade rennais', 'ستاد رين'],
  ['strasbourg', 'ستراسبورغ'],
  ['toulouse', 'تولوز'],
  ['nantes', 'نانت'],
  ['brest', 'ستاد بريست'],
  ['stade brestois 29', 'ستاد بريست'],
  ['reims', 'ستاد ريمس'],
  ['montpellier', 'مونبلييه'],

  // European & International Clubs
  ['benfica', 'بنفيكا'],
  ['sl benfica', 'بنفيكا'],
  ['porto', 'بورتو'],
  ['fc porto', 'بورتو'],
  ['sporting cp', 'سبورتينغ لشبونة'],
  ['sporting lisbon', 'سبورتينغ لشبونة'],
  ['ajax', 'أياكس أمستردام'],
  ['psv eindhoven', 'آيندهوفن'],
  ['psv', 'آيندهوفن'],
  ['feyenoord', 'فاينورد'],
  ['celtic', 'سيلتيك'],
  ['rangers', 'رينجرز'],
  ['club brugge', 'كلوب بروج'],
  ['club brugge kv', 'كلوب بروج'],
  ['shakhtar donetsk', 'شاختار دونيتسك'],
  ['red bull salzburg', 'ريد بول سالزبورغ'],
  ['rb salzburg', 'ريد بول سالزبورغ'],
  ['galatasaray', 'غلطة سراي'],
  ['fenerbahce', 'فنربخشة'],
  ['besiktas', 'بشكتاش'],

  // Botola Pro & African Clubs
  ['raja casablanca', 'الرجاء الرياضي'],
  ['raja ca', 'الرجاء الرياضي'],
  ['wydad ac', 'الوداد الرياضي'],
  ['wydad casablanca', 'الوداد الرياضي'],
  ['as far', 'الجيش الملكي'],
  ['far rabat', 'الجيش الملكي'],
  ['rsb berkane', 'نهضة بركان'],
  ['rs berkane', 'نهضة بركان'],
  ['fus rabat', 'الفتح الرباطي'],
  ['mas fes', 'المغرب الفاسي'],
  ['maghreb fes', 'المغرب الفاسي'],
  ['hassania agadir', 'حسنية أكادير'],
  ['olympic safi', 'أولمبيك آسفي'],
  ['oc safi', 'أولمبيك آسفي'],
  ['difaa el jadida', 'الدفاع الحسني الجديدي'],
  ['ittihad tanger', 'اتحاد طنجة'],
  ['ir tanger', 'اتحاد طنجة'],
  ['codm meknes', 'النادي المكناسي'],
  ['moghreb tetouan', 'المغرب التطواني'],
  ['ma tetouan', 'المغرب التطواني'],
  ['kawkab marrakech', 'الكوكب المراكشي'],
  ['olympique dcheira', 'أولمبيك الدشيرة'],
  ['union touarga', 'اتحاد تواركة'],
  ['renaissance zemamra', 'نهضة الزمامرة'],
  ['chabab mohammedia', 'شباب المحمدية'],
  ['olympic khouribga', 'أولمبيك خريبكة'],
  ['al ahly', 'الأهلي'],
  ['al-ahly', 'الأهلي'],
  ['al ahly sc', 'الأهلي'],
  ['zamalek', 'الزمالك'],
  ['zamalek sc', 'الزمالك'],
  ['pyramids', 'بيراميدز'],
  ['pyramids fc', 'بيراميدز'],
  ['esperance de tunis', 'الترجي التونسي'],
  ['esperance tunis', 'الترجي التونسي'],
  ['etoile du sahel', 'النجم الساحلي'],
  ['club africain', 'النادي الإفريقي'],
  ['usm alger', 'اتحاد العاصمة'],
  ['mc alger', 'مولودية الجزائر'],
  ['cr belouizdad', 'شباب بلوزداد'],
  ['js kabylie', 'شبيبة القبائل'],
  ['mamelodi sundowns', 'ماميلودي صن داونز'],
  ['orlando pirates', 'أورلاندو بايرتس'],
  ['tp mazembe', 'تي بي مازيمبي'],

  // Saudi & Regional Clubs
  ['al hilal', 'الهلال'],
  ['al-hilal', 'الهلال'],
  ['al nassr', 'النصر'],
  ['al-nassr', 'النصر'],
  ['al ittihad', 'الاتحاد'],
  ['al-ittihad', 'الاتحاد'],
  ['al ahli saudi', 'الأهلي السعودي'],

  // National Teams
  ['morocco', 'المغرب'],
  ['egypt', 'مصر'],
  ['algeria', 'الجزائر'],
  ['tunisia', 'تونس'],
  ['senegal', 'السنغال'],
  ['nigeria', 'نيجيريا'],
  ['ivory coast', 'ساحل العاج'],
  ['cote d ivoire', 'ساحل العاج'],
  ['cameroon', 'الكاميرون'],
  ['ghana', 'غانا'],
  ['south africa', 'جنوب أفريقيا'],
  ['mali', 'مالي'],
  ['dr congo', 'الكونغو الديمقراطية'],
  ['france', 'فرنسا'],
  ['spain', 'إسبانيا'],
  ['england', 'إنجلترا'],
  ['germany', 'ألمانيا'],
  ['italy', 'إيطاليا'],
  ['portugal', 'البرتغال'],
  ['brazil', 'البرازيل'],
  ['argentina', 'الأرجنتين'],
  ['netherlands', 'هولندا'],
  ['belgium', 'بلجيكا'],
  ['croatia', 'كرواتيا'],
  ['uruguay', 'أوروغواي'],
  ['colombia', 'كولومبيا'],
  ['usa', 'الولايات المتحدة'],
  ['united states', 'الولايات المتحدة'],
  ['mexico', 'المكسيك'],
  ['japan', 'اليابان'],
  ['south korea', 'كوريا الجنوبية'],
  ['saudi arabia', 'السعودية'],
  ['qatar', 'قطر'],
  ['uae', 'الإمارات'],
  ['united arab emirates', 'الإمارات'],
  ['iraq', 'العراق'],
  ['jordan', 'الأردن'],
];

const TEAM_NAME_AR_MAP = new Map<string, string>(TEAM_NAME_AR_ENTRIES);

function normalizeTeamLookupKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function translateTeamName(name: string, locale: Locale): string {
  if (!name) return '';
  if (locale !== 'ar') return name;
  // Already Arabic
  if (/[\u0600-\u06FF]/.test(name)) return name;

  const normalized = normalizeTeamLookupKey(name);
  const direct = TEAM_NAME_AR_MAP.get(normalized);
  if (direct) return direct;

  // Try stripping common club prefixes/suffixes (FC, CF, SC, AC, AS)
  const stripped = normalized
    .replace(/^(fc|cf|sc|ac|as|cd|ud|rc|rcd|ssc|ss|vfb|vfl|rb|sc|ogc|losc)\s+/i, '')
    .replace(/\s+(fc|cf|sc|ac|kv)$/i, '')
    .trim();

  return TEAM_NAME_AR_MAP.get(stripped) || name;
}

export function getTeamDisplayName(
  team: { name: LocalizedString },
  locale: Locale
): string {
  const localized = team.name[locale] || team.name.ar || team.name.en;
  if (locale === 'ar') {
    return translateTeamName(localized, 'ar');
  }
  return localized;
}

function normalizeArabicSearch(text: string): string {
  return text
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveEnglishSearchFromArabic(query: string): string | null {
  const trimmed = query.trim();
  if (!trimmed || !/[\u0600-\u06FF]/.test(trimmed)) return null;

  const normQuery = normalizeArabicSearch(trimmed);
  for (const [enName, arName] of TEAM_NAME_AR_ENTRIES) {
    const normAr = normalizeArabicSearch(arName);
    if (normAr === normQuery || normAr.includes(normQuery) || normQuery.includes(normAr)) {
      if (enName.length >= 3) {
        return enName;
      }
    }
  }
  return null;
}
