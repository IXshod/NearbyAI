import { config } from "../config";
import { searchLivePlaces, toPlaceResults } from "../live/google";
import { searchOsmPlaces, searchTerms, toOsmResults } from "../live/osm";
import { resolveCenter, rememberLiveTarget, officialUrl } from "../api/service";
import type { AgentAnswer, Coordinates, EventResult, Lang, PlaceResult, SearchFilters } from "../types";
import { planQuery } from "./planner";
import { buildContextBlock } from "./prompts";
import { runAgent } from "./orchestrator";

export interface ChatInput {
  query: string;
  lang?: Lang;
  location?: Coordinates | null;
  city?: string | null;
  filters?: SearchFilters;
  history?: { role: "user" | "assistant"; content: string }[];
  /** Google Places key from the environment, or pasted in the interface. */
  googleKey?: string | null;
}

export type LiveMode = "google" | "osm" | "demo";

export function isNearbyQuestion(query: string, lang: Lang): boolean {
  const text = query.trim().toLowerCase();
  if (!text) return false;

  const plan = planQuery(text, lang);
  if (plan.categories.length > 0 || plan.wantsBooking || plan.locationQuery) return true;

  const nearbyTerms = [
    "near", "nearby", "around", "closest", "where", "open now", "to eat", "to visit",
    "près", "pres", "proche", "autour", "où", "ouvert", "manger", "visiter",
    "قرب", "بالقرب", "حول", "قريب", "أين", "فين", "مفتوح", "مكان",
  ];
  return nearbyTerms.some((term) => text.includes(term));
}

export interface ChatPrepared {
  answer: AgentAnswer;
  context: string;
  places: PlaceResult[];
  events: EventResult[];
  mode: LiveMode;
  liveError?: string;
}

function attachBooking(places: PlaceResult[], events: EventResult[]): void {
  for (const item of places) {
    const website = officialUrl(item.place.website) ?? undefined;
    rememberLiveTarget("place", item.place.id, {
      name: item.place.name,
      website,
      phone: item.place.phone,
    });
    item.booking = website
      ? { mode: "website", url: website, phone: item.place.phone }
      : { mode: "inapp", phone: item.place.phone };
  }

  for (const item of events) {
    const website = officialUrl(item.venue?.website) ?? undefined;
    rememberLiveTarget("event", item.event.id, {
      name: item.event.title,
      website,
      phone: item.venue?.phone,
    });
    item.sample = true;
    item.booking = website
      ? { mode: "website", url: website, phone: item.venue?.phone }
      : { mode: "inapp", phone: item.venue?.phone };
  }
}

/**
 * Retrieval for one chat turn: live places first, local events added, and the
 * grounded context the language model must use. No answer is written here.
 */
export async function prepareChat(input: ChatInput): Promise<ChatPrepared> {
  const lang = input.lang ?? "en";
  const query = (input.query ?? "").trim();
  const plan = planQuery(query, lang, input.filters ?? {});
  const resolved = resolveCenter({
    location: input.location,
    city: input.city ?? plan.locationQuery,
    lang,
  });
  const radiusKm = plan.filters.maxDistanceKm ?? config.defaultRadiusKm;

  let places: PlaceResult[] = [];
  let mode: LiveMode = "demo";
  let liveError: string | undefined;
  const nearby = isNearbyQuestion(query, lang);

  const googleKey = (input.googleKey ?? "").trim() || (process.env.GOOGLE_PLACES_API_KEY ?? "").trim();
  if (nearby && googleKey) {
    const live = await searchLivePlaces({
      query: radiusKm >= 300 ? `${query || "places to visit"} Tunisia` : (query || "places to visit"),
      lat: resolved.center.lat,
      lon: resolved.center.lon,
      radiusKm,
      lang,
      apiKey: googleKey,
    });
    if (live.places.length > 0) {
      places = toPlaceResults(live.places, resolved.center);
      mode = "google";
    } else {
      liveError = live.error;
    }
  }

  if (nearby && places.length === 0) {
    const osm = await searchOsmPlaces({
      query,
      categories: plan.categories,
      lat: resolved.center.lat,
      lon: resolved.center.lon,
      radiusKm,
      lang,
    });
    if (osm.places.length > 0) {
      places = toOsmResults(osm.places, resolved.center, searchTerms(query));
      mode = "osm";
    } else {
      liveError = liveError ?? osm.error;
    }
  }

  const answer = await runAgent({
    query,
    lang,
    location: input.location,
    city: input.city ?? plan.locationQuery,
    filters: input.filters ?? {},
    useLLM: false,
    livePlaces: places,
    history: input.history ?? [],
    generalConversation: !nearby,
  });

  attachBooking(answer.places, answer.events);

  const modeLine = !nearby
    ? "MODE: general conversation. No nearby-place lookup is required."
    : mode === "google"
      ? "SOURCE: live Google Places records."
      : mode === "osm"
        ? "SOURCE: live OpenStreetMap records."
        : "SOURCE: local sample records.";
  const context = [modeLine, nearby ? buildContextBlock(lang, answer.places, answer.events) : "CONTEXT: not applicable."]
    .filter(Boolean)
    .join("\n\n");

  return {
    answer,
    context,
    places: answer.places,
    events: answer.events,
    mode,
    liveError,
  };
}

