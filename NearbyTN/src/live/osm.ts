import { haversineKm } from "../lib/geo";
import { normalize } from "../lib/text";
import type { Coordinates, Lang, Localized, Place, PlaceResult } from "../types";

/**
 * Live places from OpenStreetMap. No API key is needed. Overpass gives phone,
 * website and opening hours when the map record has them. Photon is the backup.
 */

const OVERPASS_ENDPOINTS = [
  "https://overpass.osm.ch/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];
const PHOTON_URL = "https://photon.komoot.io/api/";
const CACHE_TTL_MS = 4 * 60_000;
const USER_AGENT = "NearbyTN/1.0 (local demo app)";

interface OsmElement {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
}

interface PhotonFeature {
  geometry?: { coordinates?: number[] };
  properties?: Record<string, unknown>;
}

export interface OsmResult {
  places: Place[];
  error?: "network" | "none";
  via?: "overpass" | "photon";
}

const DESCRIPTION: Record<Lang, string> = {
  en: "Live OpenStreetMap listing",
  fr: "Fiche OpenStreetMap en direct",
  ar: "سجل مباشر من OpenStreetMap",
};

const STOPWORDS = new Set([
  "the", "and", "for", "with", "near", "nearby", "around", "from", "this", "that", "best", "good",
  "les", "des", "une", "dans", "avec", "pres", "près", "proche", "autour", "pour", "est", "sont",
  "cher", "cheap", "open", "ouvert", "now", "maintenant", "tonight", "soir", "weekend", "week",
  "في", "قرب", "من", "على", "مع", "هذا", "هذه", "الآن", "الان", "الليلة", "أفضل", "افضل",
]);

/** Category filters in Overpass QL. */
const CATEGORY_CLAUSES: Record<string, string[]> = {
  restaurant: ['[amenity~"^(restaurant|fast_food)$"]'],
  cafe: ['[amenity~"^(cafe|ice_cream)$"]'],
  nightclub: ['[amenity~"^(nightclub|bar|pub|casino)$"]'],
  bar: ['[amenity~"^(bar|pub|biergarten)$"]'],
  sport: ['[sport]', '[leisure~"^(fitness_centre|sports_centre|stadium|pitch|track|swimming_pool)$"]'],
  culture: [
    '[tourism~"^(museum|gallery|attraction|artwork)$"]',
    '[amenity~"^(theatre|cinema|arts_centre)$"]',
  ],
  market: ['[amenity=marketplace]', '[shop~"^(mall|department_store|gift|craft)$"]'],
  wellness: ['[leisure~"^(spa|sauna)$"]', '[shop=massage]', '[amenity=spa]'],
  outdoor: ['[leisure~"^(park|garden|nature_reserve)$"]', '[natural=beach]'],
  kids: ['[leisure~"^(playground|water_park)$"]', '[tourism=zoo]'],
  activity: ['[leisure~"^(bowling_alley|amusement_arcade|escape_game|miniature_golf)$"]'],
};

const DEFAULT_CLAUSES = [
  '[amenity~"^(restaurant|cafe|bar|nightclub)$"]',
  '[tourism~"^(museum|gallery|attraction)$"]',
  '[leisure~"^(park|fitness_centre|sports_centre)$"]',
];

export function searchTerms(query: string): string[] {
  return normalize(query)
    .split(/[^a-z0-9\u0600-\u06ff]+/i)
    .map((word) => word.trim())
    .filter((word) => word.length >= 3 && !STOPWORDS.has(word) && !/^\d+$/.test(word))
    .slice(0, 3);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildClauses(lat: number, lon: number, radiusKm: number, categories: string[], terms: string[]): string[] {
  const around = radiusKm >= 300
    ? "(area.searchArea)"
    : `(around:${Math.round(Math.min(Math.max(radiusKm, 0.3), 30) * 1000)},${lat},${lon})`;
  const filters = new Set<string>();
  const selected = categories.filter((category) => CATEGORY_CLAUSES[category]);
  for (const category of selected) {
    for (const clause of CATEGORY_CLAUSES[category] ?? []) filters.add(clause);
  }
  for (const term of terms) filters.add(`[name~"${escapeRegex(term)}",i]`);
  if (filters.size === 0) for (const clause of DEFAULT_CLAUSES) filters.add(clause);
  return [...filters].map((clause) => `nwr${around}${clause};`);
}

function buildQuery(lat: number, lon: number, radiusKm: number, categories: string[], terms: string[]): string {
  const clauses = buildClauses(lat, lon, radiusKm, categories, terms);
  if (radiusKm >= 300) {
    return `[out:json][timeout:20];\narea["name:en"="Tunisia"]->.searchArea;\n(\n  ${clauses.join("\n  ")}\n);\nout center 50;`;
  }
  return `[out:json][timeout:12];\n(\n  ${clauses.join("\n  ")}\n);\nout center 50;`;
}

function textTag(tags: Record<string, string>, lang: Lang, base = "name"): string | undefined {
  const localized = tags[`${base}:${lang}`];
  if (localized?.trim()) return localized.trim();
  if (base !== "name") return undefined;
  return (
    tags.name?.trim() ||
    tags["name:en"]?.trim() ||
    tags.brand?.trim() ||
    tags.operator?.trim() ||
    undefined
  );
}

function localizedFrom(tags: Record<string, string>, lang: Lang): Localized {
  const fallback = textTag(tags, lang) ?? "";
  return {
    en: textTag(tags, "en") ?? fallback,
    fr: textTag(tags, "fr") ?? fallback,
    ar: textTag(tags, "ar") ?? fallback,
  };
}

function categoryOf(tags: Record<string, string>): Place["category"] {
  const amenity = tags.amenity;
  if (amenity === "nightclub" || amenity === "casino") return "nightclub";
  if (amenity === "bar" || amenity === "pub" || amenity === "biergarten") return "bar";
  if (amenity === "cafe" || amenity === "ice_cream") return "cafe";
  if (amenity === "restaurant" || amenity === "fast_food") return "restaurant";
  if (amenity === "marketplace") return "market";
  if (amenity === "theatre" || amenity === "cinema" || amenity === "arts_centre") return "culture";
  if (tags.tourism === "museum" || tags.tourism === "gallery" || tags.tourism === "attraction") return "culture";
  if (tags.tourism === "zoo" || tags.leisure === "playground" || tags.leisure === "water_park") return "kids";
  if (tags.natural === "beach" || ["park", "garden", "nature_reserve"].includes(tags.leisure ?? "")) return "outdoor";
  if (["spa", "sauna"].includes(tags.leisure ?? "") || tags.shop === "massage") return "wellness";
  if (tags.sport || ["fitness_centre", "sports_centre", "stadium", "pitch", "track", "swimming_pool"].includes(tags.leisure ?? "")) {
    return "sport";
  }
  if (["bowling_alley", "amusement_arcade", "escape_game", "miniature_golf"].includes(tags.leisure ?? "")) return "activity";
  return "activity";
}

function addressOf(tags: Record<string, string>): string {
  const street = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
  const city = tags["addr:city"] ?? tags["addr:suburb"] ?? tags["addr:town"] ?? "";
  const full = tags["addr:full"] ?? "";
  const value = [street, city].filter(Boolean).join(", ") || full;
  return value.trim();
}

function websiteOf(tags: Record<string, string>): string | undefined {
  const raw = tags.website ?? tags["contact:website"] ?? tags.url;
  if (!raw) return undefined;
  const first = raw.split(/[;\s]+/)[0] ?? "";
  if (!/^https?:\/\//i.test(first)) return undefined;
  return first;
}

function phoneOf(tags: Record<string, string>): string | undefined {
  return tags.phone ?? tags["contact:phone"] ?? tags["contact:mobile"];
}

function usefulTags(tags: Record<string, string>): string[] {
  const values = [
    ...(tags.cuisine ?? "").split(";"),
    ...(tags.sport ?? "").split(";"),
    tags.leisure ?? "",
    tags.amenity ?? "",
    tags.tourism ?? "",
    tags.shop ?? "",
  ]
    .map((value) => normalize(value.trim()).replace(/\s+/g, "-"))
    .filter((value) => value.length > 1);
  return [...new Set(values)].slice(0, 5);
}

function openingHours(tags: Record<string, string>, lang: Lang): string {
  const hours = tags.opening_hours?.trim();
  if (!hours) return "";
  return hours;
}

/** Map one OSM record to our model. Null when there is no name or position. */
export function mapOsmElement(raw: OsmElement, lang: Lang): Place | null {
  const tags = raw.tags ?? {};
  const name = textTag(tags, lang);
  const lat = raw.lat ?? raw.center?.lat;
  const lon = raw.lon ?? raw.center?.lon;
  if (!raw.type || !raw.id || !name || typeof lat !== "number" || typeof lon !== "number") return null;

  const address = addressOf(tags);
  const hours = openingHours(tags, lang);
  const category = categoryOf(tags);
  const detail = tags.cuisine ?? tags.sport ?? tags.leisure ?? tags.tourism ?? tags.amenity ?? "";

  return {
    id: `osm:${raw.type}/${raw.id}`,
    name: localizedFrom(tags, lang),
    category,
    city: tags["addr:city"] ?? "live",
    lat,
    lon,
    description: {
      en: `${DESCRIPTION.en}${detail ? ` · ${detail.replace(/_/g, " ")}` : ""}.`,
      fr: `${DESCRIPTION.fr}${detail ? ` · ${detail.replace(/_/g, " ")}` : ""}.`,
      ar: `${DESCRIPTION.ar}${detail ? ` · ${detail.replace(/_/g, " ")}` : ""}.`,
    },
    address: {
      en: address || "Address not listed",
      fr: address || "Adresse non indiquée",
      ar: address || "العنوان غير مذكور",
    },
    rating: 0,
    reviews: 0,
    priceLevel: 2,
    tags: usefulTags(tags),
    features: [],
    phone: phoneOf(tags),
    website: websiteOf(tags),
    hours: {},
    source: "osm",
    hoursNote: { en: hours, fr: hours, ar: hours },
  };
}

const cache = new Map<string, { at: number; result: OsmResult }>();

export interface OsmQuery {
  query: string;
  categories: string[];
  lat: number;
  lon: number;
  radiusKm: number;
  lang: Lang;
  limit?: number;
}

async function runOverpass(ql: string): Promise<OsmElement[]> {
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": USER_AGENT },
        body: `data=${encodeURIComponent(ql)}`,
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) continue;
      const text = await response.text();
      if (!text.trim().startsWith("{")) continue;
      const payload = JSON.parse(text) as { elements?: OsmElement[] };
      if (!Array.isArray(payload.elements)) continue;
      return payload.elements;
    } catch {
      // Try the next mirror.
    }
  }
  return [];
}

async function runPhoton(args: OsmQuery, terms: string[]): Promise<Place[]> {
  const radius = Math.min(Math.max(args.radiusKm, 0.3), 30);
  const latDelta = radius / 111;
  const lonDelta = radius / (111 * Math.max(0.2, Math.cos((args.lat * Math.PI) / 180)));
  const bbox = [args.lon - lonDelta, args.lat - latDelta, args.lon + lonDelta, args.lat + latDelta]
    .map((value) => value.toFixed(4))
    .join(",");

  const searches: { q: string; tag?: string }[] = [];
  if (terms.length > 0) searches.push({ q: terms.join(" ") });
  for (const category of args.categories.slice(0, 2)) {
    const tag: Record<string, string> = {
      restaurant: "amenity:restaurant",
      cafe: "amenity:cafe",
      nightclub: "amenity:nightclub",
      bar: "amenity:bar",
      culture: "tourism:museum",
      outdoor: "leisure:park",
      sport: "leisure:sports_centre",
    };
    searches.push({ q: category, tag: tag[category] });
  }
  if (searches.length === 0) searches.push({ q: "restaurant" });

  const places: Place[] = [];
  for (const search of searches.slice(0, 2)) {
    const url = new URL(PHOTON_URL);
    url.searchParams.set("q", search.q);
    url.searchParams.set("bbox", bbox);
    url.searchParams.set("limit", "20");
    url.searchParams.set("lang", args.lang);
    if (search.tag) url.searchParams.set("osm_tag", search.tag);
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) continue;
      const payload = (await response.json()) as { features?: PhotonFeature[] };
      for (const feature of payload.features ?? []) {
        const props = feature.properties ?? {};
        const coords = feature.geometry?.coordinates ?? [];
        const name = typeof props.name === "string" ? props.name.trim() : "";
        const lat = coords[1];
        const lon = coords[0];
        if (!name || typeof lat !== "number" || typeof lon !== "number") continue;
        const osmKey = typeof props.osm_key === "string" ? props.osm_key : "";
        const osmValue = typeof props.osm_value === "string" ? props.osm_value : "";
        const tags = osmKey && osmValue ? { [osmKey]: osmValue } : {};
        const city = typeof props.city === "string" ? props.city : typeof props.state === "string" ? props.state : "live";
        const street = [props.housenumber, props.street].filter((part) => typeof part === "string").join(" ");
        const hours = typeof props.opening_hours === "string" ? props.opening_hours : "";
        places.push({
          id: `osm:${typeof props.osm_type === "string" ? props.osm_type.slice(0, 1) : "x"}/${String(props.osm_id ?? `${lat},${lon}`)}`,
          name: { en: name, fr: name, ar: name },
          category: categoryOf(tags),
          city,
          lat,
          lon,
          description: {
            en: `${DESCRIPTION.en}${osmValue ? ` · ${osmValue.replace(/_/g, " ")}` : ""}.`,
            fr: `${DESCRIPTION.fr}${osmValue ? ` · ${osmValue.replace(/_/g, " ")}` : ""}.`,
            ar: `${DESCRIPTION.ar}${osmValue ? ` · ${osmValue.replace(/_/g, " ")}` : ""}.`,
          },
          address: {
            en: street || city,
            fr: street || city,
            ar: street || city,
          },
          rating: 0,
          reviews: 0,
          priceLevel: 2,
          tags: osmValue ? [normalize(osmValue).replace(/\s+/g, "-")] : [],
          features: [],
          hours: {},
          source: "osm",
          hoursNote: { en: hours, fr: hours, ar: hours },
        });
      }
    } catch {
      // Try the next search.
    }
  }
  return places;
}

function dedupe(places: Place[]): Place[] {
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const place of places) {
    const key = `${normalize(place.name.en)}|${place.lat.toFixed(3)}|${place.lon.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(place);
  }
  return out;
}

export async function searchOsmPlaces(args: OsmQuery): Promise<OsmResult> {
  const terms = searchTerms(args.query);
  const key = [
    normalize(args.query),
    args.categories.join(","),
    args.lat.toFixed(3),
    args.lon.toFixed(3),
    args.radiusKm,
    args.lang,
  ].join("|");

  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.result;

  const ql = buildQuery(args.lat, args.lon, args.radiusKm, args.categories, terms);
  const elements = await runOverpass(ql);
  let places = dedupe(
    elements
      .map((element) => mapOsmElement(element, args.lang))
      .filter((place): place is Place => place !== null),
  );
  let via: OsmResult["via"] = "overpass";

  if (places.length === 0) {
    places = dedupe(await runPhoton(args, terms));
    via = "photon";
  }

  const result: OsmResult = {
    places: places.slice(0, 40),
    via: places.length > 0 ? via : undefined,
    error: places.length === 0 ? "none" : undefined,
  };
  cache.set(key, { at: Date.now(), result });
  return result;
}

/** Live OSM records as ranked results. Name matches come before far-away ones. */
export function toOsmResults(places: Place[], center: Coordinates, terms: string[] = []): PlaceResult[] {
  const wanted = terms.map((term) => normalize(term)).filter(Boolean);
  return places
    .map((place) => {
      const distanceKm = haversineKm(center, place);
      const haystack = normalize(`${place.name.en} ${place.name.fr} ${place.tags.join(" ")}`);
      const matches = wanted.filter((term) => haystack.includes(term)).length;
      const relevance = matches * 3 + 1 / (1 + distanceKm);
      return {
        kind: "place" as const,
        place,
        distanceKm,
        status: { open: false, unknown: true, live: true, note: place.hoursNote },
        relevance,
        score: relevance,
        snippet: place.description.en,
        matchedOn: place.tags.slice(0, 2),
      };
    })
    .sort((a, b) => b.relevance - a.relevance || (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
}

export function clearOsmCache(): void {
  cache.clear();
}
