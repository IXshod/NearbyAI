import { haversineKm } from "../lib/geo";
import { nowInTunis, windowForDay, getOpenInfo } from "../lib/time";
import type { Corpus } from "../rag/corpus";
import { rankEvents, rankPlaces } from "../rag/retriever";
import type {
  Coordinates,
  DayKey,
  EventResult,
  Lang,
  PlaceDetails,
  PlaceResult,
  SearchFilters,
  TraceStep,
} from "../types";
import { DAY_KEYS } from "../types";

export interface AgentContext {
  corpus: Corpus;
  center: Coordinates;
  centerLabel: string;
  lang: Lang;
  now: Date;
  trace: TraceStep[];
}

export interface PlaceToolArgs {
  query: string;
  filters?: SearchFilters;
  limit?: number;
}

/** Tool 1: nearest places, filtered by category, distance, rating and open state. */
export function toolSearchPlaces(ctx: AgentContext, args: PlaceToolArgs): PlaceResult[] {
  const filters: SearchFilters = { ...args.filters };
  const results = rankPlaces(ctx.corpus, {
    query: args.query,
    lang: ctx.lang,
    center: ctx.center,
    filters,
    limit: args.limit ?? 6,
    now: ctx.now,
  });
  ctx.trace.push({
    node: "tool.search_places",
    detail: `query="${args.query}" · ${results.length} place(s)${filters.openNow ? " · open only" : ""}${
      filters.maxDistanceKm ? ` · ≤ ${filters.maxDistanceKm} km` : ""
    }`,
    ok: results.length > 0,
  });
  return results;
}

/** Tool 2: upcoming events, next occurrence first. */
export function toolUpcomingEvents(
  ctx: AgentContext,
  args: { query: string; filters?: SearchFilters; limit?: number; windowDays?: number },
): EventResult[] {
  const results = rankEvents(ctx.corpus, {
    query: args.query,
    lang: ctx.lang,
    center: ctx.center,
    filters: args.filters ?? {},
    limit: args.limit ?? 6,
    now: ctx.now,
    windowDays: args.windowDays ?? 21,
  });
  ctx.trace.push({
    node: "tool.upcoming_events",
    detail: `query="${args.query}" · ${results.length} event(s) in ${args.windowDays ?? 21} days`,
    ok: results.length > 0,
  });
  return results;
}

/** Tool 3: full record for one place, with its week of opening hours. */
export function toolPlaceDetails(ctx: AgentContext, placeId: string): PlaceDetails | null {
  const place = ctx.corpus.places.get(placeId);
  if (!place) {
    ctx.trace.push({ node: "tool.place_details", detail: `place ${placeId} not found`, ok: false });
    return null;
  }
  const weeklyHours = DAY_KEYS.map((day: DayKey) => ({ day, window: windowForDay(place.hours, day) }));
  const upcoming = rankEvents(ctx.corpus, {
    query: "",
    lang: ctx.lang,
    center: ctx.center,
    filters: {},
    limit: 30,
    now: ctx.now,
    windowDays: 30,
  }).filter((item) => item.event.venueId === placeId);
  ctx.trace.push({
    node: "tool.place_details",
    detail: `${place.id} · ${upcoming.length} event(s) at this venue`,
    ok: true,
  });
  return {
    place,
    distanceKm: haversineKm(ctx.center, place),
    status: getOpenInfo(place.hours, nowInTunis(ctx.now)),
    weeklyHours,
    upcoming: upcoming.slice(0, 4),
  };
}

/** Tool 4: area resolution from the local gazetteer. */
export function toolResolveArea(ctx: AgentContext, areaKey: string): { label: string } | null {
  const city = ctx.corpus.cities.find((item) => item.key === areaKey);
  if (!city) {
    ctx.trace.push({ node: "tool.resolve_area", detail: `${areaKey} unknown`, ok: false });
    return null;
  }
  ctx.center = { lat: city.lat, lon: city.lon };
  ctx.centerLabel = city.name[ctx.lang];
  ctx.trace.push({
    node: "tool.resolve_area",
    detail: `${city.key} → ${city.lat.toFixed(4)}, ${city.lon.toFixed(4)}`,
    ok: true,
  });
  return { label: city.name[ctx.lang] };
}
