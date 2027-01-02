import { config } from "../config";
import { HOBBY_LABELS, HOBBY_RULES } from "../lib/hobbies";
import { formatDistance, haversineKm, isValidCoordinates } from "../lib/geo";
import {
  CATEGORY_LABELS,
  DAY_LABELS,
  EVENT_CATEGORY_LABELS,
  FEATURE_LABELS,
  TAG_LABELS,
  categoryLabel,
  clientDictionary,
  formatClock,
} from "../lib/i18n";
import { getOpenInfo, nowInTunis, windowForDay } from "../lib/time";
import { buildCorpus, loadCities } from "../rag/corpus";
import type { Corpus } from "../rag/corpus";
import { rankEvents, rankPlaces } from "../rag/retriever";
import type {
  CityRecord,
  Coordinates,
  DayKey,
  EventResult,
  Lang,
  Localized,
  PlaceDetails,
  PlaceResult,
  SearchFilters,
  SearchRequest,
} from "../types";
import { DAY_KEYS } from "../types";

let corpusCache: Corpus | null = null;

export function getCorpus(): Corpus {
  if (!corpusCache) corpusCache = buildCorpus();
  return corpusCache;
}

export function resetCorpus(): void {
  corpusCache = null;
}

export function nearestCity(cities: CityRecord[], point: Coordinates): CityRecord | null {
  let best: { city: CityRecord; km: number } | null = null;
  for (const city of cities) {
    const km = haversineKm(point, city);
    if (!best || km < best.km) best = { city, km };
  }
  return best?.city ?? null;
}

export interface CenterResolution {
  center: Coordinates;
  label: string;
  source: "browser" | "city" | "default";
}

export function resolveCenter(input: {
  location?: Coordinates | null;
  city?: string | null;
  lang: Lang;
}): CenterResolution {
  const corpus = getCorpus();
  if (isValidCoordinates(input.location)) {
    const city = nearestCity(corpus.cities, input.location);
    return {
      center: input.location,
      label: city ? city.name[input.lang] : input.lang === "ar" ? "موقعك" : input.lang === "fr" ? "votre position" : "your position",
      source: "browser",
    };
  }
  if (input.city) {
    const city =
      corpus.cities.find((item) => item.key === input.city) ??
      corpus.cities.find((item) => item.name.en.toLowerCase() === input.city?.toLowerCase());
    if (city) return { center: { lat: city.lat, lon: city.lon }, label: city.name[input.lang], source: "city" };
  }
  const fallback = corpus.cities.find((item) => item.key === "tunis_centre");
  return {
    center: fallback ? { lat: fallback.lat, lon: fallback.lon } : { ...config.defaultCenter },
    label: fallback ? fallback.name[input.lang] : "Tunis",
    source: "default",
  };
}

export interface SearchBundle {
  places: PlaceResult[];
  events: EventResult[];
  center: Coordinates;
  centerLabel: string;
  /** Filters really used, after the question added its own radius or category. */
  filters: SearchFilters;
}

export function searchAll(request: SearchRequest & { includeEvents?: boolean }): SearchBundle {
  const lang = request.lang ?? "en";
  const corpus = getCorpus();
  const resolved = resolveCenter({ location: request.location, city: request.city, lang });
  const filters: SearchFilters = { ...(request.filters ?? {}) };
  const limit = request.limit ?? 8;
  const now = new Date();

  const places = rankPlaces(corpus, {
    query: request.query ?? "",
    lang,
    center: resolved.center,
    filters,
    limit,
    now,
  });

  const events = request.includeEvents
    ? rankEvents(corpus, {
        query: request.query ?? "",
        lang,
        center: resolved.center,
        filters,
        limit: 6,
        now,
        windowDays: filters.windowDays ?? 21,
      })
    : [];

  return { places, events, center: resolved.center, centerLabel: resolved.label, filters };
}

export function upcomingEvents(request: {
  query?: string;
  lang?: Lang;
  location?: Coordinates | null;
  city?: string | null;
  filters?: SearchFilters;
  limit?: number;
}): { events: EventResult[]; center: Coordinates; centerLabel: string } {
  const lang = request.lang ?? "en";
  const corpus = getCorpus();
  const resolved = resolveCenter({ location: request.location, city: request.city, lang });
  const events = rankEvents(corpus, {
    query: request.query ?? "",
    lang,
    center: resolved.center,
    filters: request.filters ?? {},
    limit: request.limit ?? 12,
    now: new Date(),
    windowDays: request.filters?.windowDays ?? 21,
  });
  return { events, center: resolved.center, centerLabel: resolved.label };
}

export function placeDetails(input: {
  placeId: string;
  lang?: Lang;
  location?: Coordinates | null;
  city?: string | null;
}): PlaceDetails | null {
  const lang = input.lang ?? "en";
  const corpus = getCorpus();
  const place = corpus.places.get(input.placeId);
  if (!place) return null;
  const resolved = resolveCenter({ location: input.location, city: input.city, lang });
  const now = new Date();
  const upcoming = rankEvents(corpus, {
    query: "",
    lang,
    center: resolved.center,
    filters: {},
    limit: 40,
    now,
    windowDays: 30,
  }).filter((item) => item.event.venueId === place.id);

  return {
    place,
    distanceKm: haversineKm(resolved.center, place),
    status: getOpenInfo(place.hours, nowInTunis(now)),
    weeklyHours: DAY_KEYS.map((day: DayKey) => ({ day, window: windowForDay(place.hours, day) })),
    upcoming: upcoming.slice(0, 5),
  };
}

/** Everything the client needs to render in one language. */

/**
 * Live results are not in the local corpus. We keep the few fields a booking
 * needs for a short time, so the user can book a live place or event.
 */
interface LiveTarget {
  name: Localized;
  website?: string;
  phone?: string;
}

const liveTargets = new Map<string, LiveTarget>();

function targetKey(kind: "place" | "event", id: string): string {
  return `${kind}:${id}`;
}

/** Accept only a real http(s) address. Example domains are demo data. */
export function officialUrl(value: string | undefined | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (/(^|\.)example\.(tn|com|org|net)$/i.test(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function rememberLiveTarget(
  kind: "place" | "event",
  id: string,
  target: { name: Localized; website?: string; phone?: string },
): void {
  if (liveTargets.size > 300) liveTargets.clear();
  liveTargets.set(targetKey(kind, id), {
    name: target.name,
    website: officialUrl(target.website) ?? undefined,
    phone: target.phone,
  });
}

export function liveTarget(kind: "place" | "event", id: string): { website?: string; phone?: string } {
  const target = liveTargets.get(targetKey(kind, id));
  return { website: target?.website, phone: target?.phone };
}

/** Name of a place or event, for a booking. Null when the record does not exist. */
export function bookableTarget(kind: "place" | "event", id: string): Localized | null {
  const corpus = getCorpus();
  if (kind === "place") return corpus.places.get(id)?.name ?? liveTargets.get(targetKey(kind, id))?.name ?? null;
  return corpus.events.get(id)?.title ?? liveTargets.get(targetKey(kind, id))?.name ?? null;
}

export function meta(lang: Lang) {
  const corpus = getCorpus();
  const now = new Date();
  const tunisNow = nowInTunis(now);
  return {
    lang,
    dir: lang === "ar" ? "rtl" : "ltr",
    strings: clientDictionary(lang),
    categories: Object.entries(CATEGORY_LABELS).map(([key, value]) => ({ key, label: value[lang] })),
    hobbies: HOBBY_RULES.map((rule) => {
      const count = [...corpus.places.values()].filter((place) => place.tags.some((tag) => rule.tags.includes(tag)))
        .length;
      return { key: rule.key, label: HOBBY_LABELS[rule.key]?.[lang] ?? rule.key, tags: rule.tags, count };
    }).filter((hobby) => hobby.count > 0),
    eventCategories: Object.entries(EVENT_CATEGORY_LABELS).map(([key, value]) => ({ key, label: value[lang] })),
    tags: Object.fromEntries(Object.entries(TAG_LABELS).map(([key, value]) => [key, value[lang]])),
    features: Object.fromEntries(Object.entries(FEATURE_LABELS).map(([key, value]) => [key, value[lang]])),
    days: Object.fromEntries(Object.entries(DAY_LABELS).map(([key, value]) => [key, value[lang]])),
    cities: loadCities().map((city) => ({ key: city.key, label: city.name[lang], lat: city.lat, lon: city.lon })),
    defaultCenter: config.defaultCenter,
    defaultRadiusKm: config.defaultRadiusKm,
    dataset: { places: corpus.places.size, events: corpus.events.size, chunks: corpus.chunks.length },
    now: {
      iso: now.toISOString(),
      localTime: formatClock(now, lang),
      dayKey: tunisNow.dayKey,
      dayIndex: tunisNow.dayIndex,
      dateISO: tunisNow.dateISO,
    },
    llmEnabled: Boolean(config.groqApiKey),
    llmModel: config.groqModel,
    googleKeyOnServer: Boolean(process.env.GOOGLE_PLACES_API_KEY),
    liveSource: process.env.GOOGLE_PLACES_API_KEY ? "google" : "osm",
    categoryLabelOf: (category: string) => categoryLabel(category, lang),
    distanceExample: formatDistance(2.4, lang),
  };
}

export function health() {
  const corpus = getCorpus();
  return {
    ok: true,
    places: corpus.places.size,
    events: corpus.events.size,
    chunks: corpus.chunks.length,
    llm: Boolean(config.groqApiKey),
    time: new Date().toISOString(),
  };
}
