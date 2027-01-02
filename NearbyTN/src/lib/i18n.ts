import type { DayKey, Lang, Localized, OpenInfo } from "../types";
import { DAY_KEYS } from "../types";

export const CATEGORY_LABELS: Record<string, Localized> = {
  restaurant: { en: "Restaurant", fr: "Restaurant", ar: "مطعم" },
  cafe: { en: "Café", fr: "Café", ar: "مقهى" },
  nightclub: { en: "Nightclub", fr: "Boîte de nuit", ar: "ملهى ليلي" },
  bar: { en: "Bar", fr: "Bar", ar: "بار" },
  sport: { en: "Sport", fr: "Sport", ar: "رياضة" },
  culture: { en: "Culture", fr: "Culture", ar: "ثقافة" },
  market: { en: "Market", fr: "Marché", ar: "سوق" },
  wellness: { en: "Wellness", fr: "Bien-être", ar: "عافية" },
  outdoor: { en: "Outdoor", fr: "Plein air", ar: "في الهواء الطلق" },
  kids: { en: "Family", fr: "Famille", ar: "عائلي" },
  activity: { en: "Activity", fr: "Activité", ar: "نشاط" },
};

export const EVENT_CATEGORY_LABELS: Record<string, Localized> = {
  music: { en: "Music", fr: "Musique", ar: "موسيقى" },
  sport: { en: "Sport", fr: "Sport", ar: "رياضة" },
  nightlife: { en: "Nightlife", fr: "Vie nocturne", ar: "حياة ليلية" },
  show: { en: "Show", fr: "Spectacle", ar: "عرض" },
  food: { en: "Food", fr: "Gastronomie", ar: "أكل" },
  market: { en: "Market", fr: "Marché", ar: "سوق" },
  wellness: { en: "Wellness", fr: "Bien-être", ar: "عافية" },
  culture: { en: "Culture", fr: "Culture", ar: "ثقافة" },
  tech: { en: "Tech", fr: "Tech", ar: "تقنية" },
};

export const TAG_LABELS: Record<string, Localized> = {
  terrace: { en: "Terrace", fr: "Terrasse", ar: "تراس" },
  seafood: { en: "Seafood", fr: "Poisson", ar: "أسماك" },
  "date-night": { en: "Date night", fr: "Sortie en amoureux", ar: "خروج رومانسي" },
  traditional: { en: "Traditional", fr: "Traditionnel", ar: "تقليدي" },
  family: { en: "Family", fr: "Famille", ar: "عائلي" },
  vegetarian: { en: "Vegetarian", fr: "Végétarien", ar: "نباتي" },
  coffee: { en: "Coffee", fr: "Café", ar: "قهوة" },
  cheap: { en: "Cheap", fr: "Bon marché", ar: "رخيص" },
  running: { en: "Running", fr: "Course", ar: "جري" },
  outdoor: { en: "Outdoor", fr: "Plein air", ar: "خارجي" },
  free: { en: "Free", fr: "Gratuit", ar: "مجاني" },
  community: { en: "Community", fr: "Communauté", ar: "مجتمع" },
  party: { en: "Party", fr: "Fête", ar: "حفلة" },
  house: { en: "House music", fr: "House", ar: "هاوس" },
  "late-night": { en: "Late night", fr: "Tard le soir", ar: "سهرة متأخرة" },
  dance: { en: "Dance", fr: "Danse", ar: "رقص" },
  padel: { en: "Padel", fr: "Padel", ar: "بادل" },
  sport: { en: "Sport", fr: "Sport", ar: "رياضة" },
  coaching: { en: "Coaching", fr: "Coaching", ar: "تدريب" },
  indoor: { en: "Indoor", fr: "Intérieur", ar: "داخلي" },
  local: { en: "Local", fr: "Local", ar: "محلي" },
  food: { en: "Food", fr: "Cuisine", ar: "طعام" },
  beach: { en: "Beach", fr: "Plage", ar: "شاطئ" },
  pool: { en: "Pool", fr: "Piscine", ar: "مسبح" },
  sunset: { en: "Sunset", fr: "Coucher de soleil", ar: "غروب" },
  grill: { en: "Grill", fr: "Grillades", ar: "مشويات" },
  garden: { en: "Garden", fr: "Jardin", ar: "حديقة" },
  cocktails: { en: "Cocktails", fr: "Cocktails", ar: "كوكتيلات" },
  rooftop: { en: "Rooftop", fr: "Rooftop", ar: "سطح" },
  music: { en: "Music", fr: "Musique", ar: "موسيقى" },
  sailing: { en: "Sailing", fr: "Voile", ar: "إبحار" },
  kayak: { en: "Kayak", fr: "Kayak", ar: "كاياك" },
  lessons: { en: "Lessons", fr: "Cours", ar: "دروس" },
  tea: { en: "Tea", fr: "Thé", ar: "شاي" },
  view: { en: "View", fr: "Vue", ar: "إطلالة" },
  tourist: { en: "Tourist", fr: "Touristique", ar: "سياحي" },
  museum: { en: "Museum", fr: "Musée", ar: "متحف" },
  art: { en: "Art", fr: "Art", ar: "فن" },
  culture: { en: "Culture", fr: "Culture", ar: "ثقافة" },
  jazz: { en: "Jazz", fr: "Jazz", ar: "جاز" },
  "live-music": { en: "Live music", fr: "Musique live", ar: "موسيقى مباشرة" },
  night: { en: "Night", fr: "Nuit", ar: "ليل" },
  history: { en: "History", fr: "Histoire", ar: "تاريخ" },
  concert: { en: "Concert", fr: "Concert", ar: "حفل" },
  cinema: { en: "Cinema", fr: "Cinéma", ar: "سينما" },
  business: { en: "Business", fr: "Affaires", ar: "أعمال" },
  mediterranean: { en: "Mediterranean", fr: "Méditerranéen", ar: "متوسطي" },
  wifi: { en: "Fast wifi", fr: "Wifi rapide", ar: "واي فاي سريع" },
  work: { en: "Work friendly", fr: "Pour travailler", ar: "مناسب للعمل" },
  quiet: { en: "Quiet", fr: "Calme", ar: "هادئ" },
  games: { en: "Games", fr: "Jeux", ar: "ألعاب" },
  group: { en: "Group", fr: "Groupe", ar: "مجموعة" },
  thai: { en: "Thai", fr: "Thaï", ar: "تايلاندي" },
  takeaway: { en: "Takeaway", fr: "À emporter", ar: "سفري" },
  spicy: { en: "Spicy", fr: "Épicé", ar: "حار" },
  "fine-dining": { en: "Fine dining", fr: "Gastronomie", ar: "مطعم راقٍ" },
  theatre: { en: "Theatre", fr: "Théâtre", ar: "مسرح" },
  souk: { en: "Souk", fr: "Souk", ar: "سوق" },
  spices: { en: "Spices", fr: "Épices", ar: "توابل" },
  perfume: { en: "Perfume", fr: "Parfums", ar: "عطور" },
  hammam: { en: "Hammam", fr: "Hammam", ar: "حمام" },
  spa: { en: "Spa", fr: "Spa", ar: "سبا" },
  relax: { en: "Relax", fr: "Détente", ar: "استرخاء" },
  kids: { en: "Kids", fr: "Enfants", ar: "أطفال" },
  market: { en: "Market", fr: "Marché", ar: "سوق" },
  vintage: { en: "Vintage", fr: "Vintage", ar: "قديم" },
  brunch: { en: "Brunch", fr: "Brunch", ar: "فطور" },
  comedy: { en: "Comedy", fr: "Humour", ar: "كوميديا" },
  show: { en: "Show", fr: "Spectacle", ar: "عرض" },
  yoga: { en: "Yoga", fr: "Yoga", ar: "يوغا" },
  wellness: { en: "Wellness", fr: "Bien-être", ar: "عافية" },
  morning: { en: "Morning", fr: "Matin", ar: "صباح" },
  vinyl: { en: "Vinyl", fr: "Vinyle", ar: "فينيل" },
  classical: { en: "Classical", fr: "Classique", ar: "كلاسيكي" },
  crafts: { en: "Crafts", fr: "Artisanat", ar: "حرف" },
  gala: { en: "Gala", fr: "Gala", ar: "حفل" },
  fireworks: { en: "Fireworks", fr: "Feux d'artifice", ar: "ألعاب نارية" },
  tech: { en: "Tech", fr: "Tech", ar: "تقنية" },
  ai: { en: "AI", fr: "IA", ar: "ذكاء اصطناعي" },
  networking: { en: "Networking", fr: "Networking", ar: "تواصل" },
  tournament: { en: "Tournament", fr: "Tournoi", ar: "بطولة" },
  training: { en: "Training", fr: "Entraînement", ar: "تدريب" },
  "guided-tour": { en: "Guided tour", fr: "Visite guidée", ar: "زيارة مرشدة" },
};

export const FEATURE_LABELS: Record<string, Localized> = {
  outdoor: { en: "Outdoor seating", fr: "Terrasse extérieure", ar: "جلسة خارجية" },
  wifi: { en: "Wifi", fr: "Wifi", ar: "واي فاي" },
  card: { en: "Card payment", fr: "Paiement par carte", ar: "دفع بالبطاقة" },
  cash: { en: "Cash only", fr: "Espèces seulement", ar: "نقدا فقط" },
  parking: { en: "Parking", fr: "Parking", ar: "موقف سيارات" },
  accessible: { en: "Step-free access", fr: "Accès sans marche", ar: "دخول دون درج" },
  reservation: { en: "Booking needed", fr: "Réservation conseillée", ar: "ينصح بالحجز" },
  indoor: { en: "Indoor", fr: "Intérieur", ar: "داخلي" },
  rental: { en: "Equipment rental", fr: "Location de matériel", ar: "كراء تجهيزات" },
  "kids-area": { en: "Kids area", fr: "Espace enfants", ar: "فضاء أطفال" },
  "smoking-area": { en: "Smoking area", fr: "Espace fumeurs", ar: "فضاء مدخنين" },
  free: { en: "Free entry", fr: "Entrée libre", ar: "دخول مجاني" },
  takeaway: { en: "Takeaway", fr: "À emporter", ar: "سفري" },
  rooftop: { en: "Rooftop", fr: "Sur le toit", ar: "على السطح" },
  "guided-tour": { en: "Guided tour", fr: "Visite guidée", ar: "زيارة مرشدة" },
};

const PRICE_LABELS: Record<number, Localized> = {
  0: { en: "Free", fr: "Gratuit", ar: "مجاني" },
  1: { en: "Budget", fr: "Économique", ar: "اقتصادي" },
  2: { en: "Moderate", fr: "Modéré", ar: "متوسط" },
  3: { en: "Upscale", fr: "Haut de gamme", ar: "راقٍ" },
};

export const DAY_LABELS: Record<DayKey, Localized> = {
  mon: { en: "Monday", fr: "lundi", ar: "الاثنين" },
  tue: { en: "Tuesday", fr: "mardi", ar: "الثلاثاء" },
  wed: { en: "Wednesday", fr: "mercredi", ar: "الأربعاء" },
  thu: { en: "Thursday", fr: "jeudi", ar: "الخميس" },
  fri: { en: "Friday", fr: "vendredi", ar: "الجمعة" },
  sat: { en: "Saturday", fr: "samedi", ar: "السبت" },
  sun: { en: "Sunday", fr: "dimanche", ar: "الأحد" },
};

/** All interface and answer strings. The client gets the same keys from /api/meta. */
export const STRINGS: Record<string, Localized> = {
  "app.title": { en: "NearbyTN", fr: "NearbyTN", ar: "NearbyTN" },
  "app.tagline": {
    en: "Find the nearest open place or the next event, in your language.",
    fr: "Trouvez le lieu ouvert le plus proche ou le prochain événement, dans votre langue.",
    ar: "اعثر على أقرب مكان مفتوح أو الفعالية القادمة، بلغتك.",
  },
  "search.placeholder": {
    en: "A nightclub, a running club, a restaurant near La Marsa…",
    fr: "Une boîte de nuit, un club de course, un restaurant près de La Marsa…",
    ar: "ملهى ليلي، نادي جري، مطعم قرب المرسى…",
  },
  "search.button": { en: "Search", fr: "Rechercher", ar: "ابحث" },
  "search.examples": { en: "Try", fr: "Essayez", ar: "جرّب" },
  "filters.title": { en: "Filters", fr: "Filtres", ar: "المرشحات" },
  "filters.categories": { en: "Category", fr: "Catégorie", ar: "الفئة" },
  "filters.all": { en: "All", fr: "Tout", ar: "الكل" },
  "filters.radius": { en: "Radius", fr: "Rayon", ar: "النطاق" },
  "filters.minRating": { en: "Minimum rating", fr: "Note minimale", ar: "أدنى تقييم" },
  "filters.openNow": { en: "Open now", fr: "Ouvert maintenant", ar: "مفتوح الآن" },
  "filters.includeEvents": { en: "Include events", fr: "Inclure les événements", ar: "تضمين الفعاليات" },
  "filters.reset": { en: "Reset", fr: "Réinitialiser", ar: "إعادة" },
  "location.label": { en: "Your area", fr: "Votre zone", ar: "منطقتك" },
  "location.use": { en: "Use my location", fr: "Utiliser ma position", ar: "استخدم موقعي" },
  "location.detecting": { en: "Locating…", fr: "Localisation…", ar: "جارٍ تحديد الموقع…" },
  "location.denied": {
    en: "Location refused. Pick an area instead.",
    fr: "Position refusée. Choisissez une zone.",
    ar: "تم رفض الموقع. اختر منطقة.",
  },
  "location.using": { en: "Position updated", fr: "Position mise à jour", ar: "تم تحديث الموقع" },
  "results.title": { en: "Nearest matches", fr: "Résultats les plus proches", ar: "أقرب النتائج" },
  "results.count": {
    en: "{n} results within {radius}",
    fr: "{n} résultats dans {radius}",
    ar: "{n} نتائج داخل {radius}",
  },
  "results.countOne": {
    en: "{n} result within {radius}",
    fr: "{n} résultat dans {radius}",
    ar: "{n} نتيجة داخل {radius}",
  },
  "results.empty": {
    en: "Nothing matches these filters. Widen the radius or clear a filter.",
    fr: "Aucun résultat avec ces filtres. Élargissez le rayon ou retirez un filtre.",
    ar: "لا نتائج بهذه المرشحات. وسّع النطاق أو احذف مرشحا.",
  },
  "results.none": {
    en: "I did not find this in the local dataset.",
    fr: "Je n'ai pas trouvé cela dans le jeu de données local.",
    ar: "لم أجد هذا في قاعدة البيانات المحلية.",
  },
  "cards.open": { en: "Open now", fr: "Ouvert", ar: "مفتوح الآن" },
  "cards.closed": { en: "Closed", fr: "Fermé", ar: "مغلق" },
  "cards.closesAt": { en: "until {time}", fr: "jusqu'à {time}", ar: "حتى {time}" },
  "cards.opensToday": { en: "opens at {time}", fr: "ouvre à {time}", ar: "يفتح على {time}" },
  "cards.opensOn": { en: "opens {day} at {time}", fr: "ouvre {day} à {time}", ar: "يفتح {day} على {time}" },
  "cards.reviews": { en: "{n} reviews", fr: "{n} avis", ar: "{n} تقييم" },
  "cards.details": { en: "See all details", fr: "Voir tous les détails", ar: "كل التفاصيل" },
  "cards.hide": { en: "Hide details", fr: "Masquer les détails", ar: "إخفاء التفاصيل" },
  "cards.address": { en: "Address", fr: "Adresse", ar: "العنوان" },
  "cards.hours": { en: "Hours", fr: "Horaires", ar: "الأوقات" },
  "cards.phone": { en: "Phone", fr: "Téléphone", ar: "الهاتف" },
  "cards.website": { en: "Website", fr: "Site web", ar: "الموقع" },
  "cards.features": { en: "Services", fr: "Services", ar: "الخدمات" },
  "cards.ratingBreakdown": { en: "Rating details", fr: "Détail de la note", ar: "تفاصيل التقييم" },
  "cards.eventsHere": { en: "Upcoming here", fr: "À venir ici", ar: "قادم هنا" },
  "cards.nextEvent": { en: "Next: {title}, {when}", fr: "Ensuite : {title}, {when}", ar: "التالي: {title}، {when}" },
  "chat.title": { en: "NearbyTN assistant", fr: "Assistant NearbyTN", ar: "مساعد NearbyTN" },
  "chat.subtitle": {
    en: "Places and events, in your language",
    fr: "Lieux et événements, dans votre langue",
    ar: "أماكن وفعاليات، بلغتك",
  },
  "chat.open": { en: "Open the assistant", fr: "Ouvrir l'assistant", ar: "افتح المساعد" },
  "chat.close": { en: "Close the chat", fr: "Fermer le chat", ar: "أغلق المحادثة" },
  "chat.placeholder": {
    en: "A nightclub tonight, a cheap restaurant…",
    fr: "Une boîte de nuit ce soir, un restaurant pas cher…",
    ar: "ملهى ليلي الليلة، مطعم رخيص…",
  },
  "chat.send": { en: "Send", fr: "Envoyer", ar: "إرسال" },
  "chat.welcome": {
    en: "Hi! Ask me for a place or an event near you. I use the same data as the page.",
    fr: "Bonjour ! Demandez-moi un lieu ou un événement près de vous. J'utilise les mêmes données que la page.",
    ar: "مرحبا! اسألني عن مكان أو فعالية قريبة منك. أستخدم نفس بيانات الصفحة.",
  },
  "chat.thinking": { en: "Looking…", fr: "Je cherche…", ar: "أبحث…" },
  "chat.error": {
    en: "I could not answer. Try again in a moment.",
    fr: "Je n'ai pas pu répondre. Réessayez dans un instant.",
    ar: "لم أتمكن من الإجابة. أعد المحاولة بعد قليل.",
  },
  "chat.searchPage": { en: "Show on the page", fr: "Afficher sur la page", ar: "اعرض في الصفحة" },
  "chat.hint": {
    en: "Demo data · answers use the records of this page",
    fr: "Données de démo · réponses basées sur les fiches de la page",
    ar: "بيانات تجريبية · الإجابات من سجلات الصفحة",
  },
  "map.title": { en: "Map", fr: "Carte", ar: "الخريطة" },
  "map.osm": { en: "Map", fr: "Carte", ar: "خريطة" },
  "map.google": { en: "Google Maps", fr: "Google Maps", ar: "خرائط Google" },
  "map.hint": {
    en: "Pins follow the results. Click a pin to open its card.",
    fr: "Les repères suivent les résultats. Cliquez sur un repère pour ouvrir sa fiche.",
    ar: "العلامات تتبع النتائج. اضغط على علامة لفتح بطاقتها.",
  },
  "map.empty": { en: "No pin to show yet.", fr: "Aucun repère à afficher.", ar: "لا توجد علامات بعد." },
  "live.title": { en: "Live data", fr: "Données en direct", ar: "بيانات مباشرة" },
  "live.toggle": { en: "Live places from Google", fr: "Lieux en direct depuis Google", ar: "أماكن مباشرة من Google" },
  "live.key": { en: "Google Places API key", fr: "Clé API Google Places", ar: "مفتاح Google Places" },
  "live.keyHint": {
    en: "The key stays in this tab. The server does not save it.",
    fr: "La clé reste dans cet onglet. Le serveur ne l'enregistre pas.",
    ar: "المفتاح يبقى في هذا التبويب. الخادم لا يحفظه.",
  },
  "live.badge": { en: "Live · Google", fr: "Direct · Google", ar: "مباشر · Google" },
  "live.active": {
    en: "Places come from Google Places in real time. Events stay from the local dataset.",
    fr: "Les lieux viennent de Google Places en temps réel. Les événements restent du jeu local.",
    ar: "الأماكن من Google Places مباشرة. الفعاليات من قاعدة البيانات المحلية.",
  },
  "live.nokey": { en: "Add a Google Places API key to use live places.", fr: "Ajoutez une clé API Google Places pour les lieux en direct.", ar: "أضف مفتاح Google Places لاستخدام الأماكن المباشرة." },
  "live.errorKey": {
    en: "Google refused the key. Check the key and that billing is on.",
    fr: "Google a refusé la clé. Vérifiez la clé et la facturation.",
    ar: "رفض Google المفتاح. تحقق من المفتاح ومن الفاتورة.",
  },
  "live.errorQuota": { en: "Google quota reached. Showing the local dataset.", fr: "Quota Google atteint. Jeu de données local affiché.", ar: "تم بلوغ حصة Google. نعرض البيانات المحلية." },
  "live.errorNetwork": { en: "Cannot reach Google. Showing the local dataset.", fr: "Google inaccessible. Jeu de données local affiché.", ar: "تعذر الوصول إلى Google. نعرض البيانات المحلية." },
  "cards.googleMaps": { en: "Google Maps", fr: "Google Maps", ar: "خرائط Google" },
  "cards.directions": { en: "Directions", fr: "Itinéraire", ar: "الاتجاهات" },
  "demo.badge": { en: "Demo", fr: "Démo", ar: "تجريبي" },
  "events.title": { en: "Upcoming events", fr: "Événements à venir", ar: "الفعاليات القادمة" },
  "events.free": { en: "Free", fr: "Gratuit", ar: "مجاني" },
  "events.live": { en: "Happening now", fr: "En cours", ar: "جارٍ الآن" },
  "events.at": { en: "at {venue}", fr: "à {venue}", ar: "في {venue}" },
  "events.inDays": { en: "in {n} days", fr: "dans {n} jours", ar: "بعد {n} يوم" },
  "events.tomorrow": { en: "tomorrow", fr: "demain", ar: "غدا" },
  "events.today": { en: "today", fr: "aujourd'hui", ar: "اليوم" },
  "agent.title": { en: "Assistant", fr: "Assistant", ar: "المساعد" },
  "agent.thinking": { en: "The agent is searching…", fr: "L'agent cherche…", ar: "المساعد يبحث…" },
  "agent.plan": { en: "Agent steps", fr: "Étapes de l'agent", ar: "خطوات المساعد" },
  "agent.sources": { en: "Sources", fr: "Sources", ar: "المصادر" },
  "agent.llm": { en: "Answer written by the language model from the retrieved records.", fr: "Réponse rédigée par le modèle à partir des fiches récupérées.", ar: "الإجابة من نموذج اللغة اعتمادا على السجلات المسترجعة." },
  "agent.local": {
    en: "Answer built by the local agent (no GROQ_API_KEY set).",
    fr: "Réponse construite par l'agent local (GROQ_API_KEY absente).",
    ar: "الإجابة من المساعد المحلي (لا يوجد GROQ_API_KEY).",
  },
  "answer.intro": {
    en: "{n} matches near {area}, closest first.",
    fr: "{n} résultats près de {area}, du plus proche au plus loin.",
    ar: "{n} نتائج قرب {area}، الأقرب أولا.",
  },
  "answer.introOne": {
    en: "{n} match near {area}.",
    fr: "{n} résultat près de {area}.",
    ar: "{n} نتيجة قرب {area}.",
  },
  "answer.eventsIntro": {
    en: "Next events near {area}.",
    fr: "Prochains événements près de {area}.",
    ar: "الفعاليات القادمة قرب {area}.",
  },
  "answer.details": {
    en: "Details for {name}.",
    fr: "Détails de {name}.",
    ar: "تفاصيل {name}.",
  },
  "answer.note": {
    en: "Ratings, hours and events come from a demonstration dataset, not a live feed. Check by phone before you go.",
    fr: "Notes, horaires et événements viennent d'un jeu de données de démonstration, pas d'un flux réel. Vérifiez par téléphone avant d'y aller.",
    ar: "التقييمات والأوقات والفعاليات من قاعدة بيانات تجريبية وليست بيانات حية. تحقق بالهاتف قبل الذهاب.",
  },
  "footer.dataset": {
    en: "{places} places · {events} events · {chunks} indexed chunks",
    fr: "{places} lieux · {events} événements · {chunks} segments indexés",
    ar: "{places} مكان · {events} فعالية · {chunks} مقطع مفهرس",
  },
  "data.note": {
    en: "Demo data · ratings and events are sample values",
    fr: "Données de démo · notes et événements fictifs",
    ar: "بيانات تجريبية · التقييمات والفعاليات نموذجية",
  },
  "error.generic": { en: "Something failed. Try again.", fr: "Une erreur est survenue. Réessayez.", ar: "حدث خطأ. أعد المحاولة." },
  "error.query": { en: "Type a search first.", fr: "Saisissez d'abord une recherche.", ar: "اكتب بحثا أولا." },
  "filters.hobbies": { en: "Hobby", fr: "Loisir", ar: "هواية" },
  "cards.book": { en: "Book", fr: "Réserver", ar: "احجز" },
  "booking.title": { en: "Booking request", fr: "Demande de réservation", ar: "طلب حجز" },
  "booking.target": { en: "For {name}", fr: "Pour {name}", ar: "لـ {name}" },
  "booking.name": { en: "Name", fr: "Nom", ar: "الاسم" },
  "booking.phone": { en: "Phone", fr: "Téléphone", ar: "الهاتف" },
  "booking.people": { en: "People", fr: "Personnes", ar: "عدد الأشخاص" },
  "booking.note": { en: "Note (optional)", fr: "Note (facultatif)", ar: "ملاحظة (اختياري)" },
  "booking.submit": { en: "Send the request", fr: "Envoyer la demande", ar: "أرسل الطلب" },
  "booking.close": { en: "Close", fr: "Fermer", ar: "إغلاق" },
  "booking.code": { en: "Your code", fr: "Votre code", ar: "رمزك" },
  "booking.pending": {
    en: "The venue confirms by phone. Give this code when it calls.",
    fr: "L'établissement confirme par téléphone. Donnez ce code lors de l'appel.",
    ar: "المكان يؤكد بالهاتف. أعط هذا الرمز عند الاتصال.",
  },
  "booking.error": {
    en: "The request did not go through. Check the fields and try again.",
    fr: "La demande n'est pas passée. Vérifiez les champs et réessayez.",
    ar: "لم ينجح الطلب. تحقق من الحقول وأعد المحاولة.",
  },
  "booking.errorName": { en: "Write your name.", fr: "Écrivez votre nom.", ar: "اكتب اسمك." },
  "booking.errorPhone": { en: "Write a phone number that reaches you.", fr: "Écrivez un numéro de téléphone joignable.", ar: "اكتب رقم هاتف يمكن الوصول إليه." },
  "booking.errorPeople": { en: "Choose between 1 and 20 people.", fr: "Choisissez entre 1 et 20 personnes.", ar: "اختر بين شخص و20 شخصا." },
  "answer.bookHint": {
    en: "To book {name}, use the Book button on its card. You get a code, and the venue confirms by phone.",
    fr: "Pour réserver {name}, utilisez le bouton Réserver sur sa fiche. Vous recevez un code, et l'établissement confirme par téléphone.",
    ar: "لحجز {name}، استخدم زر احجز في بطاقته. تحصل على رمز، والمكان يؤكد بالهاتف.",
  },
  "sidebar.chats": { en: "Chats", fr: "Discussions", ar: "المحادثات" },
  "sidebar.new": { en: "New chat", fr: "Nouvelle discussion", ar: "محادثة جديدة" },
  "sidebar.empty": {
    en: "No chat yet. Start one.",
    fr: "Aucune discussion. Commencez-en une.",
    ar: "لا محادثات بعد. ابدأ واحدة.",
  },
  "sidebar.settings": { en: "Settings", fr: "Réglages", ar: "الإعدادات" },
  "sidebar.googleKey": { en: "Google Places key (optional)", fr: "Clé Google Places (facultatif)", ar: "مفتاح Google Places (اختياري)" },
  "sidebar.googleKeyHint": {
    en: "With a key: live ratings, phones and websites. Without it: live OpenStreetMap places.",
    fr: "Avec une clé : notes, téléphones et sites en direct. Sans clé : lieux OpenStreetMap en direct.",
    ar: "مع المفتاح: تقييمات وهواتف ومواقع مباشرة. بدونه: أماكن OpenStreetMap مباشرة.",
  },
  "chat.welcomeTitle": { en: "Ask me anything nearby.", fr: "Demandez-moi ce qui est proche.", ar: "اسألني عن أي شيء قريب." },
  "chat.welcomeBody": {
    en: "Places come live from the map. I can send a booking request and give you a receipt.",
    fr: "Les lieux viennent de la carte en direct. Je peux envoyer une demande de réservation et vous donner un reçu.",
    ar: "الأماكن تأتي مباشرة من الخريطة. أستطيع إرسال طلب حجز وإعطاءك إيصالا.",
  },
  "chat.sampleEvent": { en: "Sample schedule", fr: "Horaire exemple", ar: "موعد نموذجي" },
  "chat.liveOsm": { en: "Live · OpenStreetMap", fr: "Direct · OpenStreetMap", ar: "مباشر · OpenStreetMap" },
  "chat.liveGoogle": { en: "Live · Google", fr: "Direct · Google", ar: "مباشر · Google" },
  "chat.demoData": { en: "Sample data", fr: "Données de démo", ar: "بيانات تجريبية" },
  "chat.errorKey": {
    en: "No Groq key. Add GROQ_API_KEY to the .env file, then restart.",
    fr: "Pas de clé Groq. Ajoutez GROQ_API_KEY au fichier .env, puis relancez.",
    ar: "لا مفتاح Groq. أضف GROQ_API_KEY إلى ملف .env ثم أعد التشغيل.",
  },
  "chat.errorAi": {
    en: "Groq did not answer. Check the key and your connection, then try again.",
    fr: "Groq n'a pas répondu. Vérifiez la clé et la connexion, puis réessayez.",
    ar: "لم يجب Groq. تحقق من المفتاح والاتصال ثم أعد المحاولة.",
  },
  "chat.errorServer": { en: "The search failed. Try again.", fr: "La recherche a échoué. Réessayez.", ar: "فشل البحث. أعد المحاولة." },
  "chat.retry": { en: "Try again", fr: "Réessayer", ar: "أعد المحاولة" },
  "chat.area": { en: "Area", fr: "Zone", ar: "المنطقة" },
  "chat.untitled": { en: "New chat", fr: "Nouvelle discussion", ar: "محادثة جديدة" },
  "cards.map": { en: "Map", fr: "Carte", ar: "الخريطة" },
  "cards.official": { en: "Reserve on the official site", fr: "Réserver sur le site officiel", ar: "احجز على الموقع الرسمي" },
  "cards.inApp": { en: "Book in the app", fr: "Réserver dans l'application", ar: "احجز في التطبيق" },
  "cards.noWebsite": {
    en: "No website listed. The venue confirms your request by phone.",
    fr: "Aucun site indiqué. L'établissement confirme votre demande par téléphone.",
    ar: "لا موقع مذكور. يؤكد المكان طلبك بالهاتف.",
  },
  "cards.officialHint": {
    en: "This place has an official website.",
    fr: "Ce lieu a un site officiel.",
    ar: "لهذا المكان موقع رسمي.",
  },
  "cards.ratingNone": { en: "No rating", fr: "Pas de note", ar: "لا تقييم" },
  "cards.hoursUnknown": { en: "Opening hours not listed", fr: "Horaires non indiqués", ar: "الأوقات غير مذكورة" },
  "cards.hoursText": { en: "Hours: {hours}", fr: "Horaires : {hours}", ar: "الأوقات: {hours}" },
  "cards.websiteOfficial": { en: "Official website", fr: "Site officiel", ar: "الموقع الرسمي" },
  "receipt.title": { en: "Booking receipt", fr: "Reçu de réservation", ar: "إيصال الحجز" },
  "receipt.for": { en: "For", fr: "Pour", ar: "لـ" },
  "receipt.code": { en: "Code", fr: "Code", ar: "الرمز" },
  "receipt.status": { en: "Status", fr: "Statut", ar: "الحالة" },
  "receipt.date": { en: "Date", fr: "Date", ar: "التاريخ" },
  "receipt.name": { en: "Name", fr: "Nom", ar: "الاسم" },
  "receipt.phone": { en: "Phone", fr: "Téléphone", ar: "الهاتف" },
  "receipt.people": { en: "People", fr: "Personnes", ar: "عدد الأشخاص" },
  "receipt.note": { en: "Note", fr: "Note", ar: "ملاحظة" },
  "receipt.pendingStatus": {
    en: "Pending confirmation",
    fr: "En attente de confirmation",
    ar: "في انتظار التأكيد",
  },
  "receipt.pending": {
    en: "Request sent. The venue confirms by phone.",
    fr: "Demande envoyée. L'établissement confirme par téléphone.",
    ar: "أُرسل الطلب. يؤكد المكان بالهاتف.",
  },
  "receipt.legal": {
    en: "This is a booking request, not a confirmed reservation.",
    fr: "Ceci est une demande de réservation, pas une réservation confirmée.",
    ar: "هذا طلب حجز، وليس حجزا مؤكدا.",
  },
  "receipt.print": { en: "Print receipt", fr: "Imprimer le reçu", ar: "اطبع الإيصال" },
  "receipt.done": { en: "Done", fr: "Terminé", ar: "تم" },
  "receipt.saved": { en: "Keep this code.", fr: "Gardez ce code.", ar: "احتفظ بهذا الرمز." },
  "booking.request": { en: "Send booking request", fr: "Envoyer la demande", ar: "أرسل طلب الحجز" },
  "map.panelTitle": { en: "Map of the results", fr: "Carte des résultats", ar: "خريطة النتائج" },
  "map.show": { en: "Show the map", fr: "Voir la carte", ar: "اعرض الخريطة" },
  "map.close": { en: "Close the map", fr: "Fermer la carte", ar: "أغلق الخريطة" },
  "map.noResults": { en: "No place to show yet.", fr: "Aucun lieu à afficher.", ar: "لا مكان لعرضه بعد." },
  "footer.live": {
    en: "Places: live map data · events: sample schedule",
    fr: "Lieux : données cartographiques en direct · événements : horaires exemples",
    ar: "الأماكن: بيانات خريطة مباشرة · الفعاليات: مواعيد نموذجية",
  },
  "lang.en": { en: "English", fr: "Anglais", ar: "الإنجليزية" },
  "lang.fr": { en: "French", fr: "Français", ar: "الفرنسية" },
  "lang.ar": { en: "Arabic", fr: "Arabe", ar: "العربية" },
};

export function t(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const entry = STRINGS[key];
  let text = entry ? entry[lang] : key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.split(`{${name}}`).join(String(value));
    }
  }
  return text;
}

export function categoryLabel(category: string, lang: Lang): string {
  return CATEGORY_LABELS[category]?.[lang] ?? category;
}

export function eventCategoryLabel(category: string, lang: Lang): string {
  return EVENT_CATEGORY_LABELS[category]?.[lang] ?? CATEGORY_LABELS[category]?.[lang] ?? category;
}

export function tagLabel(tag: string, lang: Lang): string {
  return TAG_LABELS[tag]?.[lang] ?? titleize(tag);
}

export function featureLabel(feature: string, lang: Lang): string {
  return FEATURE_LABELS[feature]?.[lang] ?? titleize(feature);
}

export function priceLabel(level: number, lang: Lang): string {
  return PRICE_LABELS[Math.max(0, Math.min(3, level))]?.[lang] ?? PRICE_LABELS[2]![lang];
}

function titleize(value: string): string {
  return value
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

const LOCALES: Record<Lang, string> = { en: "en-GB", fr: "fr-FR", ar: "ar-TN-u-nu-latn" };

export function formatRating(rating: number, lang: Lang): string {
  return new Intl.NumberFormat(LOCALES[lang], {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(rating);
}

export function formatCount(value: number, lang: Lang): string {
  return new Intl.NumberFormat(LOCALES[lang]).format(value);
}

export function formatDate(date: Date, lang: Lang): string {
  return new Intl.DateTimeFormat(LOCALES[lang], {
    timeZone: "Africa/Tunis",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

export function formatDateLong(date: Date, lang: Lang): string {
  return new Intl.DateTimeFormat(LOCALES[lang], {
    timeZone: "Africa/Tunis",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

export function formatClock(date: Date, lang: Lang): string {
  return new Intl.DateTimeFormat(LOCALES[lang], {
    timeZone: "Africa/Tunis",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/** "Open now until 23:30" / "Closed, opens at 18:00" in the asked language. */
export function describeStatus(status: OpenInfo, lang: Lang, nowDay?: DayKey): string {
  if (status.open) {
    return `${t(lang, "cards.open")}${status.closesAt ? ` · ${t(lang, "cards.closesAt", { time: status.closesAt })}` : ""}`;
  }
  if (status.opensAt && status.opensDayOffset === 0) {
    return `${t(lang, "cards.closed")} · ${t(lang, "cards.opensToday", { time: status.opensAt })}`;
  }
  if (status.opensAt && status.opensDayOffset !== undefined) {
    const todayIndex = DAY_KEYS.indexOf(nowDay ?? "mon");
    const target = DAY_KEYS[(todayIndex + status.opensDayOffset + 7) % 7] ?? "mon";
    const day = DAY_LABELS[target][lang];
    return `${t(lang, "cards.closed")} · ${t(lang, "cards.opensOn", { day, time: status.opensAt })}`;
  }
  return t(lang, "cards.closed");
}

/** Labels the client uses to render the interface. */
export function clientDictionary(lang: Lang): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(STRINGS)) out[key] = value[lang];
  return out;
}
