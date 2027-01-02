import { tokenize, normalize } from "../lib/text";
import { getOpenInfo, nextOccurrence, nowInTunis } from "../lib/time";
import { haversineKm } from "../lib/geo";
import type { Corpus, CorpusChunk } from "./corpus";
import { cosine, embed } from "./embeddings";
import type {
  Coordinates,
  EventResult,
  EventRecord,
  Lang,
  OpenInfo,
  Place,
  PlaceResult,
  SearchFilters,
} from "../types";

const BM25_K1 = 1.4;
const BM25_B = 0.75;

export interface ScoredChunk {
  chunk: CorpusChunk;
  semantic: number;
  lexical: number;
  score: number;
}

function bm25(corpus: Corpus, queryTokens: string[], chunk: CorpusChunk): number {
  if (queryTokens.length === 0 || chunk.tokens.length === 0) return 0;
  const counts = new Map<string, number>();
  for (const token of chunk.tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  const avg = corpus.avgLength || 1;
  let score = 0;
  for (const token of queryTokens) {
    const tf = counts.get(token);
    if (!tf) continue;
    const idf = corpus.idf.get(token) ?? 0;
    score += (idf * (tf * (BM25_K1 + 1))) / (tf + BM25_K1 * (1 - BM25_B + (BM25_B * chunk.tokens.length) / avg));
  }
  return score;
}

/**
 * Hybrid search over the chunk index: cosine similarity (semantic) plus BM25
 * (exact words), then a linear blend. Both parts are normalised to 0..1.
 */
export function searchChunks(
  corpus: Corpus,
  query: string,
  kind?: "place" | "event",
  limit = 60,
): ScoredChunk[] {
  const queryTokens = tokenize(query);
  const queryVector = embed(query);
  const candidates = kind ? corpus.chunks.filter((chunk) => chunk.kind === kind) : corpus.chunks;

  const raw = candidates.map((chunk) => ({
    chunk,
    semantic: Math.max(0, cosine(queryVector, chunk.vector)),
    lexical: bm25(corpus, queryTokens, chunk),
  }));

  let maxSemantic = 0;
  let maxLexical = 0;
  for (const item of raw) {
    if (item.semantic > maxSemantic) maxSemantic = item.semantic;
    if (item.lexical > maxLexical) maxLexical = item.lexical;
  }

  return raw
    .map((item) => {
      const semantic = maxSemantic > 0 ? item.semantic / maxSemantic : 0;
      const lexical = maxLexical > 0 ? item.lexical / maxLexical : 0;
      return { ...item, semantic, lexical, score: 0.6 * semantic + 0.4 * lexical };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

function bestChunksByRef(scored: ScoredChunk[]): Map<string, ScoredChunk> {
  const best = new Map<string, ScoredChunk>();
  for (const item of scored) {
    const current = best.get(item.chunk.refId);
    if (!current || item.score > current.score) best.set(item.chunk.refId, item);
  }
  return best;
}

function matchesPlaceFilters(
  place: Place,
  distanceKm: number | null,
  status: OpenInfo,
  filters: SearchFilters,
): boolean {
  if (filters.categories?.length && !filters.categories.includes(place.category)) return false;
  if (filters.tags?.length && !filters.tags.some((tag) => place.tags.includes(tag))) return false;
  if (filters.minRating !== undefined && place.rating < filters.minRating) return false;
  if (filters.maxPriceLevel !== undefined && place.priceLevel > filters.maxPriceLevel) return false;
  if (filters.freeOnly && place.priceLevel > 0) return false;
  if (filters.openNow && !status.open) return false;
  if (filters.maxDistanceKm !== undefined && distanceKm !== null && distanceKm > filters.maxDistanceKm) {
    return false;
  }
  return true;
}

export interface RankOptions {
  query: string;
  lang: Lang;
  center: Coordinates | null;
  filters: SearchFilters;
  limit?: number;
  now?: Date;
}

/** Rank places by relevance, distance, rating and open status. */
export function rankPlaces(corpus: Corpus, options: RankOptions): PlaceResult[] {
  const { query, center, filters } = options;
  const limit = options.limit ?? 12;
  const now = options.now ?? new Date();
  const hasQuery = tokenize(query).length > 0;
  const scored = hasQuery ? searchChunks(corpus, query, "place", 200) : [];
  const best = bestChunksByRef(scored);

  const radius = filters.maxDistanceKm ?? 10;
  const results: PlaceResult[] = [];

  for (const place of corpus.places.values()) {
    const hit = best.get(place.id);
    const distanceKm = center ? haversineKm(center, place) : null;
    const liveStatus: OpenInfo =
      place.source === "google"
        ? { open: Boolean(place.openNow), live: true, note: place.hoursNote }
        : getOpenInfo(place.hours, nowInTunis(now));

    if (!matchesPlaceFilters(place, distanceKm, liveStatus, filters)) continue;

    const semantic = hit?.semantic ?? 0;
    const lexical = hit?.lexical ?? 0;
    const ratingScore = Math.max(0, Math.min(1, (place.rating - 3.8) / 1.1));
    const distanceScore = distanceKm === null ? 0.5 : Math.max(0, Math.min(1, distanceKm / Math.max(1, radius)));

    let score = 0.5 * semantic + 0.22 * lexical + 0.12 * ratingScore + 0.16 * (1 - distanceScore);
    if (!hasQuery) score = 0.45 * ratingScore + 0.55 * (1 - distanceScore);
    if (filters.openNow && liveStatus.open) score += 0.05;
    if (liveStatus.open) score += 0.02;
    if (filters.categories?.includes(place.category)) score += 0.04;

    results.push({
      kind: "place",
      place,
      distanceKm,
      status: liveStatus,
      relevance: semantic,
      score,
      snippet: hit?.chunk.text ?? place.description[options.lang],
      matchedOn: place.tags.filter((tag) =>
        hasQuery ? normalize(query).includes(normalize(tag)) : false,
      ),
    });
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

export interface RankEventOptions extends RankOptions {
  windowDays?: number;
}

/** Rank upcoming events by relevance, distance, rating and start time. */
export function rankEvents(corpus: Corpus, options: RankEventOptions): EventResult[] {
  const { query, center, filters } = options;
  const limit = options.limit ?? 12;
  const now = options.now ?? new Date();
  const windowDays = options.windowDays ?? filters.windowDays ?? 21;
  const horizon = now.getTime() + windowDays * 24 * 60 * 60 * 1000;
  const hasQuery = tokenize(query).length > 0;
  const scored = hasQuery ? searchChunks(corpus, query, "event", 200) : [];
  const best = bestChunksByRef(scored);
  const radius = filters.maxDistanceKm ?? 10;
  const results: EventResult[] = [];

  for (const event of corpus.events.values()) {
    const occurrence = nextOccurrence(event.schedule, now);
    if (!occurrence) continue;
    if (occurrence.start.getTime() > horizon) continue;

    const venue = corpus.places.get(event.venueId) ?? null;
    const distanceKm = center && venue ? haversineKm(center, venue) : null;
    if (filters.eventCategories?.length && !filters.eventCategories.includes(event.category)) continue;
    if (filters.minRating !== undefined && event.rating < filters.minRating) continue;
    if (filters.freeOnly && event.price > 0) continue;
    if (filters.maxDistanceKm !== undefined && distanceKm !== null && distanceKm > filters.maxDistanceKm) {
      continue;
    }
    if (filters.categories?.length && venue && !filters.categories.includes(venue.category)) continue;
    if (filters.categories?.length && !venue) continue;
    if (filters.tags?.length) {
      const wanted = filters.tags;
      const inEvent = event.tags.some((tag) => wanted.includes(tag));
      const inVenue = venue ? venue.tags.some((tag) => wanted.includes(tag)) : false;
      if (!inEvent && !inVenue) continue;
    }

    const hit = best.get(event.id);
    const semantic = hit?.semantic ?? 0;
    const lexical = hit?.lexical ?? 0;
    const ratingScore = Math.max(0, Math.min(1, (event.rating - 3.8) / 1.1));
    const distanceScore = distanceKm === null ? 0.5 : Math.max(0, Math.min(1, distanceKm / Math.max(1, radius)));
    const days = (occurrence.start.getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
    const soon = Math.max(0, 1 - Math.min(1, days / windowDays));

    let score = 0.46 * semantic + 0.2 * lexical + 0.12 * ratingScore + 0.13 * (1 - distanceScore) + 0.09 * soon;
    if (!hasQuery) score = 0.35 * ratingScore + 0.45 * (1 - distanceScore) + 0.2 * soon;
    if (occurrence.live) score += 0.06;

    results.push({
      kind: "event",
      event,
      venue,
      distanceKm,
      occurrence,
      relevance: semantic,
      score,
      snippet: hit?.chunk.text ?? event.description[options.lang],
    });
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function findEvent(corpus: Corpus, id: string): EventRecord | undefined {
  return corpus.events.get(id);
}
