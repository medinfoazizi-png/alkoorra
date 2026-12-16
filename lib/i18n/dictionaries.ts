import type { Locale } from '@/lib/types';

export interface Dictionary {
  brandName: string;
  brandDual: string;
  tagline: string;
  timezonePrefix: string;
  nav: {
    home: string;
    matches: string;
    watch: string;
    standings: string;
    news: string;
    contact: string;
    about: string;
    search: string;
  };
  actions: {
    searchPlaceholder: string;
    follow: string;
    following: string;
    installApp: string;
    installIOS: string;
    close: string;
    accept: string;
    reject: string;
    save: string;
    send: string;
    backToMatches: string;
    viewAll: string;
    share: string;
    copyLink: string;
    copied: string;
  };
  dates: {
    yesterday: string;
    today: string;
    tomorrow: string;
    pickDate: string;
  };
  matches: {
    heading: string;
    subheading: string;
    all: string;
    allLeagues: string;
    liveOnly: string;
    favorites: string;
    liveBadge: string;
    finished: string;
    postponed: string;
    cancelled: string;
    suspended: string;
    upcoming: string;
    autoRefreshNote: string;
    dataDelayedNotice: string;
    unavailableNotice: string;
    pollingPausedNote: string;
    rateLimitedTitle: string;
    rateLimitedBody: string;
    temporarilyUnavailableBody: string;
    retry: string;
    noMatches: string;
    noFavoritesHint: string;
    followedSection: string;
    details: string;
    timeline: string;
    lineups: string;
    stats: string;
    headToHead: string;
    report: string;
    venue: string;
    referee: string;
    channels: string;
    commentator: string;
    halftime: string;
    starters: string;
    substitutes: string;
    goal: string;
    yellowCard: string;
    redCard: string;
    substitution: string;
    varCheck: string;
    noEventsYet: string;
    noH2HYet: string;
    noReportYet: string;
  };
  standings: {
    title: string;
    subtitle: string;
    tableTab: string;
    scorersTab: string;
    fixturesTab: string;
    rank: string;
    team: string;
    played: string;
    won: string;
    drawn: string;
    lost: string;
    gfGa: string;
    gd: string;
    points: string;
    form: string;
    player: string;
    goals: string;
    assists: string;
    apps: string;
    championsZone: string;
    continentalZone: string;
    relegationZone: string;
    unavailable: string;
    scorersUnavailable: string;
    fixturesUnavailable: string;
    noScorers: string;
    seasonUnavailable: string;
  };
  teams: {
    squad: string;
    recentMatches: string;
    recentForm: string;
    founded: string;
    stadium: string;
    coach: string;
    position: {
      GK: string;
      DEF: string;
      MID: string;
      FWD: string;
    };
  };
  players: {
    age: string;
    nationality: string;
    height: string;
    foot: string;
    seasonStats: string;
    appearances: string;
    goals: string;
    assists: string;
    yellowCards: string;
    minutes: string;
  };
  news: {
    title: string;
    subtitle: string;
    allCategories: string;
    readMore: string;
    minRead: string;
    relatedArticles: string;
    by: string;
  };
  search: {
    title: string;
    emptyPrompt: string;
    noResults: string;
    leagues: string;
    teams: string;
    players: string;
    articles: string;
  };
  ads: {
    label: string;
    headerSlot: string;
    sidebarSlot: string;
    inArticleSlot: string;
    footerSlot: string;
  };
  cookies: {
    title: string;
    body: string;
    learnMore: string;
  };
  pwa: {
    iosTitle: string;
    iosStep1: string;
    iosStep2: string;
    offlineBanner: string;
  };
  footer: {
    rights: string;
    editorialNote: string;
    companyTitle: string;
    legalTitle: string;
    about: string;
    contact: string;
    privacy: string;
    terms: string;
    cookies: string;
    disclaimer: string;
  };
  contact: {
    title: string;
    subtitle: string;
    nameLabel: string;
    emailLabel: string;
    subjectLabel: string;
    messageLabel: string;
    successMessage: string;
    errorMessage: string;
  };
  watch: {
    title: string;
    subtitle: string;
    server1: string;
    server2: string;
    reload: string;
    loading: string;
    blockedTitle: string;
    blockedBody: string;
    unreachableBody: string;
    openExternal: string;
    switchServer: string;
    troubleshootAction: string;
    authorizedNotice: string;
    activeLabel: string;
  };
}

export const dictionaries: Record<Locale, Dictionary> = {
  ar: {
    brandName: 'الكورة',
    brandDual: 'الكورة · AlKoorra',
    tagline: 'نتائج المباريات المباشرة، القنوات الناقلة، الترتيب، وأخبار كرة القدم أولاً بأول',
    timezonePrefix: 'توقيت المغرب',
    nav: {
      home: 'الرئيسية',
      matches: 'مباريات اليوم',
      watch: 'مشاهدة المباريات',
      standings: 'الترتيب',
      news: 'الأخبار',
      contact: 'اتصل بنا',
      about: 'من نحن',
      search: 'بحث',
    },
    actions: {
      searchPlaceholder: 'ابحث عن فريق، بطولة، أو لاعب...',
      follow: 'متابعة',
      following: 'متابَع',
      installApp: 'تثبيت التطبيق',
      installIOS: 'تثبيت على iOS',
      close: 'إغلاق',
      accept: 'قبول الكل',
      reject: 'رفض غير الضروري',
      save: 'حفظ',
      send: 'إرسال الرسالة',
      backToMatches: 'العودة إلى المباريات',
      viewAll: 'عرض الكل',
      share: 'مشاركة',
      copyLink: 'نسخ الرابط',
      copied: 'تم النسخ',
    },
    dates: {
      yesterday: 'أمس',
      today: 'اليوم',
      tomorrow: 'غداً',
      pickDate: 'تاريخ آخر',
    },
    matches: {
      heading: 'مباريات اليوم',
      subheading: 'تغطية لحظية لأبرز البطولات المغربية والأفريقية والأوروبية مع القنوات الناقلة والمعلقين',
      all: 'الكل',
      allLeagues: 'جميع البطولات',
      liveOnly: 'جارية الآن',
      favorites: 'المفضلة',
      liveBadge: 'جارية الآن',
      finished: 'انتهت',
      postponed: 'مؤجلة',
      cancelled: 'ملغاة',
      suspended: 'متوقفة',
      upcoming: 'لم تبدأ بعد',
      autoRefreshNote: 'تحديث تلقائي كل 5 دقائق أثناء المباريات المباشرة',
      dataDelayedNotice: 'قد تكون البيانات متأخرة مؤقتاً — يتم عرض آخر بيانات محفوظة.',
      unavailableNotice: 'بيانات المباريات غير متوفرة حالياً من المزود الرسمي.',
      pollingPausedNote: 'تم إيقاف التحديث المباشر مؤقتاً لحماية الحصة اليومية.',
      rateLimitedTitle: 'البيانات غير متوفرة مؤقتاً',
      rateLimitedBody: 'تم تجاوز حد الطلبات المؤقت لدى مزود البيانات الرسمي (HTTP 429). يرجى المحاولة مرة أخرى بعد قليل.',
      temporarilyUnavailableBody: 'تعذر جلب البيانات من المزود الرسمي حالياً. يرجى المحاولة لاحقاً.',
      retry: 'إعادة المحاولة',
      noMatches: 'لا توجد مباريات مجدولة في هذا التاريخ ضمن الفلتر المحدد.',
      noFavoritesHint: 'اضغط على أيقونة النجمة بجانب أي فريق لمتابعته وعرض مبارياته أولاً.',
      followedSection: 'مباريات فرقك المفضلة',
      details: 'تفاصيل المباراة',
      timeline: 'الأحداث',
      lineups: 'التشكيلة',
      stats: 'الإحصائيات',
      headToHead: 'المواجهات المباشرة',
      report: 'تقرير المباراة',
      venue: 'الملعب',
      referee: 'الحكم',
      channels: 'القناة الناقلة',
      commentator: 'المعلق',
      halftime: 'الشوط الأول',
      starters: 'التشكيلة الأساسية',
      substitutes: 'البدلاء',
      goal: 'هدف',
      yellowCard: 'بطاقة صفراء',
      redCard: 'بطاقة حمراء',
      substitution: 'تبديل',
      varCheck: 'مراجعة تقنية الفيديو',
      noEventsYet: 'لم تُسجّل أحداث رسمية بعد لهذه المباراة.',
      noH2HYet: 'لا توجد مواجهات سابقة مسجلة بين الفريقين.',
      noReportYet: 'سيتم نشر التقرير التحليلي للمباراة قريباً.',
    },
    standings: {
      title: 'جداول الترتيب والهدافون',
      subtitle: 'الترتيب الرسمي، قائمة الهدافين، والنتائج حسب البطولة',
      tableTab: 'الترتيب',
      scorersTab: 'الهدافون',
      fixturesTab: 'المباريات والنتائج',
      rank: '#',
      team: 'الفريق',
      played: 'لعب',
      won: 'فاز',
      drawn: 'تعادل',
      lost: 'خسر',
      gfGa: 'له/عليه',
      gd: 'الفارق',
      points: 'النقاط',
      form: 'الشكل',
      player: 'اللاعب',
      goals: 'الأهداف',
      assists: 'التمريرات',
      apps: 'المباريات',
      championsZone: 'المراكز الأربعة الأولى / التأهل القاري',
      continentalZone: 'المسابقات القارية',
      relegationZone: 'منطقة الهبوط',
      unavailable: 'بيانات الترتيب غير متوفرة حالياً لهذا الموسم من المزود الرسمي.',
      scorersUnavailable: 'قائمة الهدافين غير متوفرة حالياً لهذا الموسم.',
      fixturesUnavailable: 'جدول مباريات هذا الموسم غير متوفر حالياً.',
      noScorers: 'لا توجد بيانات هدافين متاحة لهذه البطولة في الموسم المحدد.',
      seasonUnavailable: 'الموسم غير متوفر',
    },
    teams: {
      squad: 'قائمة اللاعبين',
      recentMatches: 'آخر المباريات والمواعيد',
      recentForm: 'آخر النتائج',
      founded: 'تأسس عام',
      stadium: 'الملعب الرئيسي',
      coach: 'المدرب',
      position: {
        GK: 'حارس مرمى',
        DEF: 'مدافع',
        MID: 'وسط ميدان',
        FWD: 'مهاجم',
      },
    },
    players: {
      age: 'العمر',
      nationality: 'الجنسية',
      height: 'الطول',
      foot: 'القدم المفضلة',
      seasonStats: 'إحصائيات الموسم',
      appearances: 'المشاركات',
      goals: 'الأهداف',
      assists: 'التمريرات الحاسمة',
      yellowCards: 'البطاقات الصفراء',
      minutes: 'الدقائق الملعوبة',
    },
    news: {
      title: 'أخبار وتحليلات الكورة',
      subtitle: 'تقارير تكتيكية، تغطية البطولة الاحترافية، ومنافسات القارة السمراء وأوروبا',
      allCategories: 'كل الأخبار',
      readMore: 'اقرأ المقال',
      minRead: 'دقائق قراءة',
      relatedArticles: 'مقالات ذات صلة',
      by: 'بقلم',
    },
    search: {
      title: 'البحث السريع',
      emptyPrompt: 'اكتب اسم فريق، بطولة مثل الدوري الإنجليزي أو دوري أبطال أوروبا، أو اسم لاعب.',
      noResults: 'لم نعثر على نتائج مطابقة لبحثك.',
      leagues: 'البطولات',
      teams: 'الفرق',
      players: 'اللاعبون',
      articles: 'المقالات',
    },
    ads: {
      label: 'إعلان',
      headerSlot: 'مساحة إعلانية مخصصة — الترويسة (728×90)',
      sidebarSlot: 'مساحة إعلانية مخصصة — الشريط الجانبي (300×250)',
      inArticleSlot: 'مساحة إعلانية مخصصة — داخل المقال',
      footerSlot: 'مساحة إعلانية مخصصة — التذييل (728×90)',
    },
    cookies: {
      title: 'إعدادات الخصوصية وملفات تعريف الارتباط',
      body: 'نستخدم ملفات تعريف الارتباط الأساسية لحفظ تفضيلات اللغة والمفضلة، وملفات تحليلية وإعلانية اختيارية لدعم استمرارية موقع الكورة.',
      learnMore: 'سياسة الكوكيز',
    },
    pwa: {
      iosTitle: 'تثبيت تطبيق الكورة على iPhone / iPad',
      iosStep1: '1. اضغط على زر المشاركة (Share) في شريط سفاري.',
      iosStep2: '2. اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).',
      offlineBanner: 'أنت غير متصل بالإنترنت — يتم عرض البيانات المحفوظة مؤقتاً',
    },
    footer: {
      rights: '© 2026 الكورة (alkoorra.com). جميع الحقوق محفوظة.',
      editorialNote: 'موقع إخباري وإحصائي متخصص في نتائج كرة القدم والتحليلات الرياضية ولا يبث أي مقاطع فيديو مقرصنة.',
      companyTitle: 'عن المنصة',
      legalTitle: 'السياسات والقانون',
      about: 'من نحن',
      contact: 'اتصل بنا',
      privacy: 'سياسة الخصوصية',
      terms: 'شروط الاستخدام',
      cookies: 'سياسة ملفات الارتباط',
      disclaimer: 'إخلاء المسؤولية',
    },
    contact: {
      title: 'تواصل مع فريق الكورة',
      subtitle: 'نرحب بملاحظاتكم، استفسارات الشراكة الإعلانية، أو الإبلاغ عن تصحيح في البيانات.',
      nameLabel: 'الاسم الكامل',
      emailLabel: 'البريد الإلكتروني',
      subjectLabel: 'الموضوع',
      messageLabel: 'نص الرسالة',
      successMessage: 'تم استلام رسالتك بنجاح. سيتواصل معك فريق التحرير في أقرب وقت.',
      errorMessage: 'يرجى التحقق من جميع الحقول وإعادة المحاولة.',
    },
    watch: {
      title: 'مشاهدة المباريات',
      subtitle: 'مشغل مباريات متجاوب يعمل على الجوال والكمبيوتر مع إمكانية التبديل بين السيرفرات المعتمدة.',
      server1: 'السيرفر 1',
      server2: 'السيرفر 2',
      reload: 'إعادة تحميل المشغل',
      loading: 'جاري تحميل المشغل...',
      blockedTitle: 'تعذر عرض المشغل داخل الصفحة',
      blockedBody: 'قام مزود البث الخارجي بحظر تضمين الإطار أو تعذر تحميل المشغل في متصفحك. يمكنك تجربة السيرفر البديل أو فتح المشغل المعتمد مباشرة.',
      unreachableBody: 'المشغل المحدد غير متاح حالياً من طرف المزود الخارجي. يرجى التبديل إلى السيرفر الآخر أو المحاولة لاحقاً.',
      openExternal: 'فتح المشغل في نافذة جديدة',
      switchServer: 'التبديل إلى',
      troubleshootAction: 'لا يعمل المشغل أو الشاشة فارغة؟',
      authorizedNotice: 'يتم عرض البث عبر مشغل خارجي معتمد. تتبع جودة وتوفر البث للمزود الخارجي.',
      activeLabel: 'المشغل النشط',
    },
  },
  fr: {
    brandName: 'AlKoorra',
    brandDual: 'AlKoorra · الكورة',
    tagline: 'Scores en direct, chaînes TV, classements et analyses football en temps réel',
    timezonePrefix: 'Heure du Maroc',
    nav: {
      home: 'Accueil',
      matches: 'Matchs du jour',
      watch: 'Direct TV',
      standings: 'Classements',
      news: 'Actualités',
      contact: 'Contact',
      about: 'À propos',
      search: 'Rechercher',
    },
    actions: {
      searchPlaceholder: 'Rechercher une équipe, ligue ou joueur...',
      follow: 'Suivre',
      following: 'Suivi',
      installApp: 'Installer l’app',
      installIOS: 'Installer sur iOS',
      close: 'Fermer',
      accept: 'Tout accepter',
      reject: 'Refuser le superflu',
      save: 'Enregistrer',
      send: 'Envoyer le message',
      backToMatches: 'Retour aux matchs',
      viewAll: 'Tout voir',
      share: 'Partager',
      copyLink: 'Copier le lien',
      copied: 'Lien copié',
    },
    dates: {
      yesterday: 'Hier',
      today: "Aujourd'hui",
      tomorrow: 'Demain',
      pickDate: 'Autre date',
    },
    matches: {
      heading: 'Matchs du jour',
      subheading: 'Botola Pro, grands championnats européens, Ligue des Champions UEFA & CAF',
      all: 'Tous',
      allLeagues: 'Toutes les compétitions',
      liveOnly: 'En direct',
      favorites: 'Favoris',
      liveBadge: 'LIVE',
      finished: 'Terminé',
      postponed: 'Reporté',
      cancelled: 'Annulé',
      suspended: 'Suspendu',
      upcoming: 'À venir',
      autoRefreshNote: 'Actualisation auto toutes les 5 min pendant les matchs en direct',
      dataDelayedNotice: 'Les données peuvent être retardées — affichage des dernières données en cache.',
      unavailableNotice: 'Les données des matchs sont actuellement indisponibles auprès du fournisseur officiel.',
      pollingPausedNote: 'Mise à jour en direct temporairement en pause pour préserver le quota.',
      rateLimitedTitle: 'Données temporairement indisponibles',
      rateLimitedBody: 'La limite temporaire de requêtes du fournisseur officiel a été atteinte (HTTP 429). Veuillez réessayer dans quelques instants.',
      temporarilyUnavailableBody: 'Impossible de récupérer les données auprès du fournisseur officiel pour le moment. Veuillez réessayer plus tard.',
      retry: 'Réessayer',
      noMatches: 'Aucun match prévu pour cette date avec ce filtre.',
      noFavoritesHint: 'Cliquez sur l’étoile à côté d’un club pour suivre ses matchs en priorité.',
      followedSection: 'Vos équipes favorites',
      details: 'Détails du match',
      timeline: 'Temps forts',
      lineups: 'Compositions',
      stats: 'Statistiques',
      headToHead: 'Confrontations',
      report: 'Résumé',
      venue: 'Stade',
      referee: 'Arbitre',
      channels: 'Chaîne TV',
      commentator: 'Commentateur',
      halftime: 'Mi-temps',
      starters: 'Titulaires',
      substitutes: 'Remplaçants',
      goal: 'But',
      yellowCard: 'Carton jaune',
      redCard: 'Carton rouge',
      substitution: 'Remplacement',
      varCheck: 'Vérification VAR',
      noEventsYet: 'Aucun événement officiel enregistré pour le moment.',
      noH2HYet: 'Aucune confrontation directe récente enregistrée.',
      noReportYet: 'Le résumé détaillé sera publié prochainement.',
    },
    standings: {
      title: 'Classements et meilleurs buteurs',
      subtitle: 'Tableaux officiels, buteurs et calendrier par compétition',
      tableTab: 'Classement',
      scorersTab: 'Buteurs',
      fixturesTab: 'Calendrier & Résultats',
      rank: '#',
      team: 'Équipe',
      played: 'J',
      won: 'G',
      drawn: 'N',
      lost: 'P',
      gfGa: 'BP/BC',
      gd: 'Diff',
      points: 'Pts',
      form: 'Forme',
      player: 'Joueur',
      goals: 'Buts',
      assists: 'Passes',
      apps: 'Matchs',
      championsZone: 'Top 4 / Qualification continentale',
      continentalZone: 'Coupes continentales',
      relegationZone: 'Zone de relégation',
      unavailable: 'Le classement est actuellement indisponible pour cette saison auprès du fournisseur officiel.',
      scorersUnavailable: 'Le classement des buteurs est actuellement indisponible pour cette saison.',
      fixturesUnavailable: 'Le calendrier de cette saison est actuellement indisponible.',
      noScorers: 'Aucune donnée de buteurs disponible pour cette compétition.',
      seasonUnavailable: 'Saison indisponible',
    },
    teams: {
      squad: 'Effectif',
      recentMatches: 'Matchs récents et à venir',
      recentForm: 'Forme récente',
      founded: 'Fondé en',
      stadium: 'Stade',
      coach: 'Entraîneur',
      position: {
        GK: 'Gardien',
        DEF: 'Défenseur',
        MID: 'Milieu',
        FWD: 'Attaquant',
      },
    },
    players: {
      age: 'Âge',
      nationality: 'Nationalité',
      height: 'Taille',
      foot: 'Pied fort',
      seasonStats: 'Statistiques de la saison',
      appearances: 'Apparitions',
      goals: 'Buts',
      assists: 'Passes décisives',
      yellowCards: 'Cartons jaunes',
      minutes: 'Minutes jouées',
    },
    news: {
      title: 'Actualités et analyses football',
      subtitle: 'Chroniques tactiques, Botola Pro, compétitions africaines et européennes',
      allCategories: 'Toutes les actualités',
      readMore: 'Lire l’article',
      minRead: 'min de lecture',
      relatedArticles: 'Articles associés',
      by: 'Par',
    },
    search: {
      title: 'Recherche rapide',
      emptyPrompt: 'Saisissez le nom d’un club, d’une compétition (Premier League, Liga) ou d’un joueur.',
      noResults: 'Aucun résultat trouvé.',
      leagues: 'Compétitions',
      teams: 'Équipes',
      players: 'Joueurs',
      articles: 'Articles',
    },
    ads: {
      label: 'Publicité',
      headerSlot: 'Emplacement publicitaire réservé — En-tête (728×90)',
      sidebarSlot: 'Emplacement publicitaire réservé — Barre latérale (300×250)',
      inArticleSlot: 'Emplacement publicitaire réservé — Dans l’article',
      footerSlot: 'Emplacement publicitaire réservé — Pied de page (728×90)',
    },
    cookies: {
      title: 'Confidentialité et cookies',
      body: 'Nous utilisons des cookies essentiels pour mémoriser votre langue et vos favoris, ainsi que des cookies analytiques/publicitaires optionnels.',
      learnMore: 'Politique de cookies',
    },
    pwa: {
      iosTitle: 'Installer AlKoorra sur iPhone / iPad',
      iosStep1: '1. Appuyez sur le bouton Partager dans Safari.',
      iosStep2: '2. Sélectionnez « Sur l’écran d’accueil ».',
      offlineBanner: 'Mode hors ligne — Données en cache affichées',
    },
    footer: {
      rights: '© 2026 AlKoorra (alkoorra.com). Tous droits réservés.',
      editorialNote: 'Média d’information et de statistiques football. Aucun flux vidéo illégal n’est hébergé ou lié.',
      companyTitle: 'Plateforme',
      legalTitle: 'Mentions légales',
      about: 'À propos',
      contact: 'Contact',
      privacy: 'Confidentialité',
      terms: 'Conditions d’utilisation',
      cookies: 'Politique de cookies',
      disclaimer: 'Avertissement',
    },
    contact: {
      title: 'Contacter l’équipe AlKoorra',
      subtitle: 'Questions rédactionnelles, partenariats publicitaires ou signalement de données.',
      nameLabel: 'Nom complet',
      emailLabel: 'Adresse e-mail',
      subjectLabel: 'Objet',
      messageLabel: 'Message',
      successMessage: 'Votre message a bien été envoyé. Notre rédaction vous répondra rapidement.',
      errorMessage: 'Veuillez vérifier tous les champs et réessayer.',
    },
    watch: {
      title: 'Regarder les matchs',
      subtitle: 'Lecteur vidéo 16:9 adaptatif sur mobile et ordinateur avec changement de serveur autorisé.',
      server1: 'Serveur 1',
      server2: 'Serveur 2',
      reload: 'Recharger le lecteur',
      loading: 'Chargement du lecteur...',
      blockedTitle: 'Intégration bloquée par le fournisseur',
      blockedBody: 'Le fournisseur externe bloque l’affichage dans un cadre intégré (iframe) ou votre navigateur restreint son chargement. Essayez l’autre serveur ou ouvrez le lecteur directement.',
      unreachableBody: 'Le serveur sélectionné est momentanément indisponible. Passez à l’autre serveur ou réessayez.',
      openExternal: 'Ouvrir le lecteur externe',
      switchServer: 'Passer au',
      troubleshootAction: 'Lecteur bloqué ou écran vide ?',
      authorizedNotice: 'Lecteur externe intégré via une source autorisée. La disponibilité dépend du fournisseur externe.',
      activeLabel: 'Serveur actif',
    },
  },
  en: {
    brandName: 'AlKoorra',
    brandDual: 'AlKoorra · الكورة',
    tagline: 'Live football scores, broadcast info, league standings, and tactical coverage',
    timezonePrefix: 'Morocco time',
    nav: {
      home: 'Home',
      matches: "Today's Matches",
      watch: 'Watch Live',
      standings: 'Standings',
      news: 'News',
      contact: 'Contact',
      about: 'About',
      search: 'Search',
    },
    actions: {
      searchPlaceholder: 'Search teams, leagues, or players...',
      follow: 'Follow',
      following: 'Following',
      installApp: 'Install App',
      installIOS: 'Install on iOS',
      close: 'Close',
      accept: 'Accept All',
      reject: 'Reject Non-Essential',
      save: 'Save',
      send: 'Send Message',
      backToMatches: 'Back to Matches',
      viewAll: 'View All',
      share: 'Share',
      copyLink: 'Copy Link',
      copied: 'Copied',
    },
    dates: {
      yesterday: 'Yesterday',
      today: 'Today',
      tomorrow: 'Tomorrow',
      pickDate: 'Pick date',
    },
    matches: {
      heading: "Today's Matches",
      subheading: 'Botola Pro, top European leagues, UEFA & CAF Champions League, Confederation Cup & World Cup',
      all: 'All',
      allLeagues: 'All Competitions',
      liveOnly: 'Live Now',
      favorites: 'Favorites',
      liveBadge: 'LIVE',
      finished: 'Finished',
      postponed: 'Postponed',
      cancelled: 'Cancelled',
      suspended: 'Suspended',
      upcoming: 'Upcoming',
      autoRefreshNote: 'Auto-refreshes every 5 min during live matches',
      dataDelayedNotice: 'Data may be delayed — showing the most recent cached update.',
      unavailableNotice: 'Match data is currently unavailable from the official data provider.',
      pollingPausedNote: 'Live polling temporarily paused to preserve daily API quota.',
      rateLimitedTitle: 'Data Temporarily Unavailable',
      rateLimitedBody: 'The official data provider rate limit was temporarily reached (HTTP 429). Please try again in a moment.',
      temporarilyUnavailableBody: 'Unable to retrieve data from the official provider right now. Please try again later.',
      retry: 'Try Again',
      noMatches: 'No matches scheduled on this date for the selected filter.',
      noFavoritesHint: 'Tap the star next to any club to follow it and pin its fixtures at the top.',
      followedSection: 'Your Followed Teams',
      details: 'Match Center',
      timeline: 'Timeline',
      lineups: 'Lineups',
      stats: 'Stats',
      headToHead: 'Head-to-Head',
      report: 'Match Report',
      venue: 'Venue',
      referee: 'Referee',
      channels: 'TV Channels',
      commentator: 'Commentator',
      halftime: 'Half-Time',
      starters: 'Starting XI',
      substitutes: 'Substitutes',
      goal: 'Goal',
      yellowCard: 'Yellow Card',
      redCard: 'Red Card',
      substitution: 'Substitution',
      varCheck: 'VAR Review',
      noEventsYet: 'No official match events recorded yet.',
      noH2HYet: 'No recent head-to-head meetings recorded.',
      noReportYet: 'Match preview and report coming soon.',
    },
    standings: {
      title: 'League Standings & Top Scorers',
      subtitle: 'Official league tables, scoring leaders, and fixtures by competition',
      tableTab: 'Standings',
      scorersTab: 'Top Scorers',
      fixturesTab: 'Fixtures & Results',
      rank: '#',
      team: 'Club',
      played: 'P',
      won: 'W',
      drawn: 'D',
      lost: 'L',
      gfGa: 'GF/GA',
      gd: 'GD',
      points: 'Pts',
      form: 'Form',
      player: 'Player',
      goals: 'Goals',
      assists: 'Assists',
      apps: 'Apps',
      championsZone: 'Top 4 / Continental Qualification',
      continentalZone: 'Continental Competitions',
      relegationZone: 'Relegation Zone',
      unavailable: 'Standings are currently unavailable for this season from the official data provider.',
      scorersUnavailable: 'Top scorers are currently unavailable for this season.',
      fixturesUnavailable: 'Fixtures for this season are currently unavailable.',
      noScorers: 'No top scorer data available for this competition in the selected season.',
      seasonUnavailable: 'Season unavailable',
    },
    teams: {
      squad: 'First-Team Squad',
      recentMatches: 'Recent & Upcoming Matches',
      recentForm: 'Recent Form',
      founded: 'Founded',
      stadium: 'Home Stadium',
      coach: 'Head Coach',
      position: {
        GK: 'Goalkeeper',
        DEF: 'Defender',
        MID: 'Midfielder',
        FWD: 'Forward',
      },
    },
    players: {
      age: 'Age',
      nationality: 'Nationality',
      height: 'Height',
      foot: 'Preferred Foot',
      seasonStats: 'Season Statistics',
      appearances: 'Appearances',
      goals: 'Goals',
      assists: 'Assists',
      yellowCards: 'Yellow Cards',
      minutes: 'Minutes Played',
    },
    news: {
      title: 'AlKoorra News & Analysis',
      subtitle: 'Tactical breakdowns, Botola Pro reports, African and European football coverage',
      allCategories: 'All News',
      readMore: 'Read Article',
      minRead: 'min read',
      relatedArticles: 'Related Articles',
      by: 'By',
    },
    search: {
      title: 'Quick Search',
      emptyPrompt: 'Type a club name, competition (Premier League, La Liga), or player name.',
      noResults: 'No matching teams, leagues, players, or articles found.',
      leagues: 'Leagues',
      teams: 'Teams',
      players: 'Players',
      articles: 'Articles',
    },
    ads: {
      label: 'Advertisement',
      headerSlot: 'Reserved Ad Slot — Header Banner (728×90)',
      sidebarSlot: 'Reserved Ad Slot — Sidebar Unit (300×250)',
      inArticleSlot: 'Reserved Ad Slot — In-Article Unit',
      footerSlot: 'Reserved Ad Slot — Footer Banner (728×90)',
    },
    cookies: {
      title: 'Privacy & Cookie Preferences',
      body: 'We use essential cookies for language and favorites, and optional analytics/advertising cookies to support AlKoorra.',
      learnMore: 'Cookie Policy',
    },
    pwa: {
      iosTitle: 'Install AlKoorra on iPhone / iPad',
      iosStep1: '1. Tap the Share button in Safari toolbar.',
      iosStep2: '2. Scroll down and tap Add to Home Screen.',
      offlineBanner: 'Offline Mode — Showing cached data',
    },
    footer: {
      rights: '© 2026 AlKoorra (alkoorra.com). All rights reserved.',
      editorialNote: 'Football scores, statistics, and sports journalism platform. No unauthorized live video streams are hosted or linked.',
      companyTitle: 'Platform',
      legalTitle: 'Legal & Policies',
      about: 'About Us',
      contact: 'Contact',
      privacy: 'Privacy Policy',
      terms: 'Terms of Use',
      cookies: 'Cookie Policy',
      disclaimer: 'Disclaimer',
    },
    contact: {
      title: 'Contact AlKoorra',
      subtitle: 'Editorial inquiries, advertising partnerships, or match data corrections.',
      nameLabel: 'Full Name',
      emailLabel: 'Email Address',
      subjectLabel: 'Subject',
      messageLabel: 'Message',
      successMessage: 'Thank you! Your message has been received by our editorial team.',
      errorMessage: 'Please check all required fields and try again.',
    },
    watch: {
      title: 'Watch Matches',
      subtitle: 'Responsive 16:9 player for mobile and desktop with approved Server 1 and Server 2 switching.',
      server1: 'Server 1',
      server2: 'Server 2',
      reload: 'Reload Player',
      loading: 'Loading player...',
      blockedTitle: 'Iframe Embedding Blocked by Provider',
      blockedBody: 'The external provider blocked embedded playback or your browser prevented the frame from loading. Switch servers or open the approved player in a new tab.',
      unreachableBody: 'The selected embed server is currently unreachable. Please switch to the backup server or try again.',
      openExternal: 'Open Approved Player',
      switchServer: 'Switch to',
      troubleshootAction: 'Player blank or blocked?',
      authorizedNotice: 'Playback is provided through an authorized external embed URL. Availability depends on the external provider.',
      activeLabel: 'Active server',
    },
  },
};

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] || dictionaries.ar;
}
