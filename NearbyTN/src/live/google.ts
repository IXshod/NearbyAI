import { haversineKm } from "../lib/geo";
import type { Coordinates, Lang, Localized, Place, PlaceResult } from "../types";

const TEXT_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText";
const CACHE_TTL_MS = 5 * 60_000;

const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.rating",
  "places.userRatingCount",
  "places.priceLevel",
  "places.types",
  "places.nationalPhoneNumber",
  "places.websiteUri",
  "places.currentOpeningHours.openNow",
  "places.currentOpeningHours.weekdayDescriptions",
  "places.regularOpeningHours.openNow",
  "places.regularOpeningHours.weekdayDescriptions",
].join(",");

export interface GooglePlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  types?: string[];
  nationalPhoneNumber?: string;
  websiteUri?: string;
  currentOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  regularOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
}

export interface LiveResult {
  places: Place[];
  error?: string;
  cached?: boolean;
}

/** Google type → our category. First match wins. */
const TYPE_TO_CATEGORY: { type: string; category: Place["category"] }[] = [
  { type: "night_club", category: "nightclub" },
  { type: "casino", category: "nightclub" },
  { type: "bar", category: "bar" },
  { type: "cafe", category: "cafe" },
  { type: "bakery", category: "cafe" },
  { type: "restaurant", category: "restaurant" },
  { type: "meal_takeaway", category: "restaurant" },
  { type: "gym", category: "sport" },
  { type: "stadium", category: "sport" },
  { type: "sports_complex", category: "sport" },
  { type: "museum", category: "culture" },
  { type: "art_gallery", category: "culture" },
  { type: "movie_theater", category: "culture" },
  { type: "performing_arts_theater", category: "culture" },
  { type: "park", category: "outdoor" },
  { type: "beach", category: "outdoor" },
  { type: "market", category: "market" },
  { type: "spa", category: "wellness" },
  { type: "bowling_alley", category: "activity" },
  { type: "amusement_park", category: "kids" },
  { type: "zoo", category: "kids" },
];

export function categoryFromTypes(types: string[] | undefined): Place["category"] {
  for (const entry of TYPE_TO_CATEGORY) {
    if (types?.includes(entry.type)) return entry.category;
  }
  return "activity";
}

export function priceLevelFromGoogle(level: string | undefined): number {
  switch (level) {
    case "PRICE_LEVEL_FREE":
      return 0;
    case "PRICE_LEVEL_INEXPENSIVE":
      return 1;
    case "PRICE_LEVEL_MODERATE":
      return 2;
    case "PRICE_LEVEL_EXPENSIVE":
    case "PRICE_LEVEL_VERY_EXPENSIVE":
      return 3;
    default:
      return 2;
  }
}

const LIVE_DESCRIPTION: Record<Lang, string> = {
  en: "Live Google Places listing.",
  fr: "Fiche Google Places en direct.",
  ar: "سجل مباشر من خرائط Google.",
};

const NAME_SUFFIX: Record<Lang, string> = { en: "", fr: "", ar: "" };

/** Convert one Google record to our Place model. Returns null when the record is unusable. */
export function mapGooglePlace(raw: GooglePlace, lang: Lang): Place | null {
  const lat = raw.location?.latitude;
  const lon = raw.location?.longitude;
  const name = raw.displayName?.text?.trim();
  if (!raw.id || !name || typeof lat !== "number" || typeof lon !== "number") return null;

  const text: Localized = { en: name, fr: name, ar: name };
  const address = raw.formattedAddress?.trim() || "";
  const hours = (raw.currentOpeningHours ?? raw.regularOpeningHours ?? {}).weekdayDescriptions ?? [];
  const openNow = raw.currentOpeningHours?.openNow ?? raw.regularOpeningHours?.openNow;
  const types = (raw.types ?? []).filter((type) => type !== "point_of_interest" && type !== "establishment");

  return {
    id: `google:${raw.id}`,
    name: { ...text, ar: name + NAME_SUFFIX.ar },
    category: categoryFromTypes(raw.types),
    city: "live",
    lat,
    lon,
    description: {
      en: `${LIVE_DESCRIPTION.en}${types[0] ? ` Type: ${types[0].replace(/_/g, " ")}.` : ""}`,
      fr: `${LIVE_DESCRIPTION.fr}${types[0] ? ` Type : ${types[0].replace(/_/g, " ")}.` : ""}`,
      ar: `${LIVE_DESCRIPTION.ar}${types[0] ? ` النوع: ${types[0].replace(/_/g, " ")}.` : ""}`,
    },
    address: { en: address, fr: address, ar: address },
    rating: typeof raw.rating === "number" ? raw.rating : 0,
    reviews: typeof raw.userRatingCount === "number" ? raw.userRatingCount : 0,
    priceLevel: priceLevelFromGoogle(raw.priceLevel),
    tags: types.slice(0, 4),
    features: [],
    phone: raw.nationalPhoneNumber,
    website: raw.websiteUri,
    hours: {},
    source: "google",
    openNow,
    hoursNote: { en: hours.join("\n"), fr: hours.join("\n"), ar: hours.join("\n") },
  };
}

const cache = new Map<string, { at: number; result: LiveResult }>();

export interface LiveQuery {
  query: string;
  lat: number;
  lon: number;
  radiusKm: number;
  lang: Lang;
  apiKey: string;
  limit?: number;
}

/**
 * Live search on Google Places (Text Search, New API). The result is cached for a
 * few minutes so typing does not spend quota.
 */
export async function searchLivePlaces(args: LiveQuery): Promise<LiveResult> {
  const key = [
    args.query.trim().toLowerCase(),
    args.lat.toFixed(3),
    args.lon.toFixed(3),
    args.radiusKm,
    args.lang,
  ].join("|");

  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    return { ...hit.result, cached: true };
  }

  const body: Record<string, unknown> = {
    textQuery: args.query.trim() || "places to visit",
    languageCode: args.lang,
    maxResultCount: Math.min(args.limit ?? 12, 20),
  };
  if (args.radiusKm < 300) {
    body.locationBias = {
      circle: {
        center: { latitude: args.lat, longitude: args.lon },
        radius: Math.min(Math.max(args.radiusKm * 1000, 200), 50_000),
      },
    };
  }

  try {
    const response = await fetch(TEXT_SEARCH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": args.apiKey,
        "X-Goog-FieldMask": FIELD_MASK,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const detail = await response.text();
      console.warn(`[live] Google Places returned ${response.status}: ${detail.slice(0, 160)}`);
      const error =
        response.status === 400 || response.status === 401 || response.status === 403
          ? "key"
          : "quota";
      return { places: [], error };
    }

    const payload = (await response.json()) as { places?: GooglePlace[] };
    const places = (payload.places ?? [])
      .map((raw) => mapGooglePlace(raw, args.lang))
      .filter((place): place is Place => place !== null);

    const result: LiveResult = { places };
    cache.set(key, { at: Date.now(), result });
    return result;
  } catch (error) {
    console.warn(`[live] call failed: ${(error as Error).message}`);
    return { places: [], error: "network" };
  }
}

/** Live records as ranked results, in the order Google returned them. */
export function toPlaceResults(places: Place[], center: Coordinates): PlaceResult[] {
  return places.map((place, index) => {
    const rank = Math.max(0, 1 - index * 0.04);
    return {
      kind: "place",
      place,
      distanceKm: haversineKm(center, place),
      status: { open: Boolean(place.openNow), live: true, note: place.hoursNote },
      relevance: rank,
      score: rank,
      snippet: place.description.en,
      matchedOn: place.tags.slice(0, 2),
    };
  });
}

export function clearLiveCache(): void {
  cache.clear();
}
