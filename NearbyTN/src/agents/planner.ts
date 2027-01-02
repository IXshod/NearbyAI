import { normalize, tokenize } from "../lib/text";
import { detectHobby, hobbyTags } from "../lib/hobbies";
import { loadCities } from "../rag/corpus";
import type { CityRecord, Lang, SearchFilters } from "../types";
import { config } from "../config";

export interface Plan {
  intent: "places" | "events" | "both";
  categories: string[];
  filters: SearchFilters;
  locationQuery: string | null;
  locationHint: string | null;
  needsDetails: boolean;
  /** True when the question asks to book or to reserve. */
  wantsBooking: boolean;
  keywords: string[];
}

interface KeywordRule {
  category: string;
  terms: string[];
}

/** Words that point to a place category. English, French and Arabic. */
const CATEGORY_RULES: KeywordRule[] = [
  {
    category: "restaurant",
    terms: [
      "restaurant", "eat", "eating", "dinner", "lunch", "food", "brunch", "meal", "dine",
      "manger", "resto", "diner", "dîner", "dejeuner", "déjeuner", "repas", "cuisine",
      "مطعم", "أكل", "اكل", "عشاء", "غداء", "طعام", "فطور",
    ],
  },
  {
    category: "cafe",
    terms: ["cafe", "café", "coffee", "tea", "breakfast", "cafeteria", "قهوة", "مقهى", "شاي", "فطور"],
  },
  {
    category: "nightclub",
    terms: [
      "nightclub", "night club", "clubbing", "party", "dance", "dj",
      "boite", "boîte", "discotheque", "discothèque", "soiree", "soirée",
      "ملهى", "ديسكو", "حفلة", "سهرة", "رقص",
    ],
  },
  {
    category: "bar",
    terms: ["bar", "pub", "drink", "drinks", "cocktail", "cocktails", "rooftop", "بار", "مشروب", "كوكتيل"],
  },
  {
    category: "sport",
    terms: [
      "running", "run", "jog", "jogging", "padel", "tennis", "sailing", "kayak", "sport",
      "gym", "fitness", "course", "courir", "salle de sport", "voile",
      "رياضة", "جري", "بادل", "كاياك", "ابحار", "إبحار", "نادي رياضي",
    ],
  },
  {
    category: "culture",
    terms: [
      "museum", "gallery", "theatre", "theater", "cinema", "movie", "concert", "culture",
      "art", "show", "exhibition", "musee", "musée", "galerie", "théâtre", "cinéma", "exposition",
      "متحف", "معرض", "مسرح", "سينما", "حفل", "ثقافة", "فن",
    ],
  },
  {
    category: "market",
    terms: ["market", "souk", "marché", "marche", "flea", "brocante", "سوق"],
  },
  { category: "wellness", terms: ["hammam", "spa", "massage", "yoga", "wellness", "حمام", "سبا", "يوغا", "استرخاء"] },
  { category: "outdoor", terms: ["beach", "plage", "park", "parc", "outdoor", "walk", "plage", "شاطئ", "حديقة", "مشي"] },
  { category: "kids", terms: ["kids", "children", "family", "enfants", "famille", "parc", "أطفال", "عائلة", "عائلي"] },
  { category: "activity", terms: ["escape", "bowling", "activity", "game", "jeu", "activité", "نشاط", "لعبة", "هروب"] },
];

const EVENT_TERMS = [
  "event", "events", "what's on", "whats on", "happening", "tonight", "this weekend", "weekend",
  "upcoming", "agenda", "concert", "party", "match", "tournament", "meetup",
  "evenement", "événement", "événements", "aujourd'hui", "ce soir", "ce week-end", "week-end",
  "programme", "brocante", "tournoi", "rencontre",
  "فعالية", "فعاليات", "حدث", "أحداث", "اليوم", "الليلة", "نهاية الأسبوع", "حفلة", "برنامج", "بطولة",
];

const OPEN_NOW_TERMS = [
  "open now", "open", "currently open", "right now", "now",
  "ouvert", "ouverte", "ouvert maintenant", "en ce moment", "maintenant",
  "مفتوح", "مفتوح الآن", "الآن", "الان",
];

const FREE_TERMS = ["free", "gratuit", "gratuite", "مجاني", "مجانا", "ببلاش"];
const CHEAP_TERMS = [
  "cheap", "cheaper", "budget", "affordable", "pas cher", "moins cher", "economique", "économique",
  "رخيص", "أرخص", "ارخص", "اقتصادي",
];
const TOP_RATED_TERMS = ["best", "top rated", "highly rated", "highest rated", "meilleur", "mieux noté", "الأفضل", "أفضل"];
const DETAIL_TERMS = ["details", "detail", "détails", "infos", "information", "تفاصيل", "معلومات"];
const BOOK_TERMS = [
  "book", "booking", "reserve", "reservation", "réservation", "reserver", "réserver",
  "احجز", "حجز", "أحجز",
];

const includesAny = (text: string, terms: string[]): boolean => {
  const padded = ` ${text} `;
  return terms.some((term) => padded.includes(` ${normalize(term)} `));
};

function detectCategories(normalized: string): string[] {
  const found: string[] = [];
  for (const rule of CATEGORY_RULES) {
    if (rule.terms.some((term) => normalized.includes(normalize(term)))) found.push(rule.category);
  }
  return found;
}

function parseRadius(normalized: string): number | undefined {
  const km = normalized.match(/(\d+(?:[.,]\d+)?)\s*(km|kilometre|kilometres|kilomètre|kilomètres|كلم|كم)/);
  if (km) {
    const value = Number(km[1]?.replace(",", "."));
    if (Number.isFinite(value) && value > 0) return Math.min(value, config.maxRadiusKm);
  }
  const meters = normalized.match(/(\d{3,5})\s*(m|metres|mètres|متر|م)\b/);
  if (meters) {
    const value = Number(meters[1]) / 1000;
    if (Number.isFinite(value) && value > 0) return Math.min(value, config.maxRadiusKm);
  }
  return undefined;
}

function parseMinRating(normalized: string): number | undefined {
  const match = normalized.match(/(\d(?:[.,]\d)?)\s*(?:\/|\s*)(?:5|sur 5|etoiles|étoiles|نجوم)?/);
  const star = normalized.match(/(\d(?:[.,]\d)?)\s*(?:stars|étoiles|etoiles|etoile|étoile|نجوم|نجمة)/);
  const target = star ?? (/(note|rating|noté|note de|تقييم)/.test(normalized) ? match : null);
  if (!target) return undefined;
  const value = Number(target[1]?.replace(",", "."));
  if (!Number.isFinite(value) || value < 0 || value > 5) return undefined;
  return value;
}

let cityCache: CityRecord[] | null = null;

function cityList(): CityRecord[] {
  if (!cityCache) cityCache = loadCities();
  return cityCache;
}

export function findCity(query: string, knownCities: CityRecord[] = cityList()): CityRecord | null {
  const normalized = ` ${normalize(query)} `;
  let best: { city: CityRecord; length: number } | null = null;
  for (const city of knownCities) {
    const names = [city.name.en, city.name.fr, city.name.ar, ...city.aliases];
    for (const name of names) {
      const candidate = normalize(name);
      if (!candidate) continue;
      if (normalized.includes(` ${candidate} `) || normalized.includes(` ${candidate},`)) {
        if (!best || candidate.length > best.length) best = { city, length: candidate.length };
      }
    }
  }
  return best?.city ?? null;
}

/** Rule-based multilingual planner. It turns free text into an explicit search plan. */
export function planQuery(query: string, lang: Lang, defaults: SearchFilters = {}): Plan {
  const normalized = normalize(query);
  const tokens = tokenize(query);
  const categories = detectCategories(normalized);
  const wantsEvents = includesAny(normalized, EVENT_TERMS);
  const wantsOpenNow = includesAny(normalized, OPEN_NOW_TERMS);
  const wantsFree = includesAny(normalized, FREE_TERMS);
  const wantsCheap = includesAny(normalized, CHEAP_TERMS);
  const wantsTop = includesAny(normalized, TOP_RATED_TERMS);
  const needsDetails = includesAny(normalized, DETAIL_TERMS);
  const wantsBooking = includesAny(normalized, BOOK_TERMS);
  const hobby = categories.length === 0 ? detectHobby(query) : null;
  const radius = parseRadius(normalized);
  const minRating = parseMinRating(normalized) ?? (wantsTop ? 4.4 : undefined);
  const city = findCity(query);

  const filters: SearchFilters = { ...defaults };
  if (categories.length > 0) filters.categories = categories;
  if (radius !== undefined) filters.maxDistanceKm = radius;
  if (minRating !== undefined) filters.minRating = minRating;
  if (wantsFree) filters.freeOnly = true;
  if (wantsCheap && filters.maxPriceLevel === undefined) filters.maxPriceLevel = 2;
  if (wantsOpenNow) filters.openNow = true;
  if (hobby) filters.tags = hobbyTags(hobby.key);

  const placeish = categories.some((category) => category !== "culture");
  const intent: Plan["intent"] = wantsEvents && placeish ? "both" : wantsEvents ? "events" : "places";

  return {
    intent,
    categories,
    filters,
    locationQuery: city ? city.key : null,
    locationHint: city ? city.name[lang] : null,
    needsDetails,
    wantsBooking,
    keywords: tokens,
  };
}

export function describePlan(plan: Plan, lang: Lang): string[] {
  const steps = [`intent: ${plan.intent}`];
  if (plan.wantsBooking) steps.push("intent: booking");
  if (plan.filters.tags?.length) steps.push(`hobby tags: ${plan.filters.tags.join(", ")}`);
  if (plan.categories.length) steps.push(`categories: ${plan.categories.join(", ")}`);
  if (plan.filters.openNow) steps.push("filter: open now");
  if (plan.filters.freeOnly) steps.push("filter: free");
  if (plan.filters.maxPriceLevel !== undefined) steps.push(`filter: price ≤ ${plan.filters.maxPriceLevel}`);
  if (plan.filters.minRating !== undefined) steps.push(`filter: rating ≥ ${plan.filters.minRating}`);
  if (plan.filters.maxDistanceKm !== undefined) steps.push(`filter: ≤ ${plan.filters.maxDistanceKm} km`);
  if (plan.locationHint) steps.push(`area: ${plan.locationHint}`);
  void lang;
  return steps;
}
