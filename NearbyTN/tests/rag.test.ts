import { describe, expect, test } from "bun:test";

import { buildCorpus } from "../src/rag/corpus";
import { rankEvents, rankPlaces, searchChunks } from "../src/rag/retriever";

const corpus = buildCorpus();
const LA_MARSA = { lat: 36.8783, lon: 10.3247 };
const FIXED_NOW = new Date("2026-12-08T10:00:00Z");

const ids = (items: { place: { id: string } }[]) => items.map((item) => item.place.id);

describe("corpus", () => {
  test("indexes every place and event in three languages", () => {
    expect(corpus.places.size).toBeGreaterThan(25);
    expect(corpus.events.size).toBeGreaterThan(10);
    const langs = new Set(corpus.chunks.map((chunk) => chunk.lang));
    expect([...langs].sort()).toEqual(["ar", "en", "fr"]);
  });

  test("chunks carry tokens and vectors", () => {
    const chunk = corpus.chunks[0]!;
    expect(chunk.tokens.length).toBeGreaterThan(3);
    expect(chunk.vector.length).toBe(512);
  });
});

describe("place retrieval", () => {
  test("English query finds the running club", () => {
    const results = rankPlaces(corpus, {
      query: "running club",
      lang: "en",
      center: LA_MARSA,
      filters: { maxDistanceKm: 10 },
      limit: 6,
    });
    expect(ids(results)).toContain("marsa-run-club");
  });

  test("French query finds a nightclub", () => {
    const results = rankPlaces(corpus, {
      query: "boîte de nuit",
      lang: "fr",
      center: LA_MARSA,
      filters: {},
      limit: 6,
    });
    expect(results.some((item) => item.place.category === "nightclub")).toBe(true);
  });

  test("Arabic query finds a café", () => {
    const results = rankPlaces(corpus, {
      query: "مقهى",
      lang: "ar",
      center: LA_MARSA,
      filters: {},
      limit: 6,
    });
    expect(results.some((item) => item.place.category === "cafe")).toBe(true);
  });

  test("Arabic query for a cheap restaurant stays on restaurants", () => {
    const results = rankPlaces(corpus, {
      query: "مطعم رخيص",
      lang: "ar",
      center: LA_MARSA,
      filters: { categories: ["restaurant"], maxPriceLevel: 2 },
      limit: 6,
    });
    expect(results.length).toBeGreaterThan(0);
    for (const item of results) {
      expect(item.place.category).toBe("restaurant");
      expect(item.place.priceLevel).toBeLessThanOrEqual(2);
    }
  });

  test("radius filter removes far places", () => {
    const results = rankPlaces(corpus, {
      query: "",
      lang: "en",
      center: LA_MARSA,
      filters: { maxDistanceKm: 1 },
      limit: 20,
    });
    expect(results.length).toBeGreaterThan(0);
    for (const item of results) expect(item.distanceKm ?? 0).toBeLessThanOrEqual(1);
  });

  test("rating filter works", () => {
    const results = rankPlaces(corpus, {
      query: "",
      lang: "en",
      center: LA_MARSA,
      filters: { minRating: 4.5, maxDistanceKm: 15 },
      limit: 20,
    });
    expect(results.length).toBeGreaterThan(0);
    for (const item of results) expect(item.place.rating).toBeGreaterThanOrEqual(4.5);
  });

  test("query without matches still returns nearby places", () => {
    const results = rankPlaces(corpus, {
      query: "zzzz unknown thing",
      lang: "en",
      center: LA_MARSA,
      filters: { maxDistanceKm: 5 },
      limit: 5,
    });
    expect(results.length).toBeGreaterThan(0);
  });
});

describe("event retrieval", () => {
  test("jazz query finds the jazz night", () => {
    const results = rankEvents(corpus, {
      query: "jazz",
      lang: "en",
      center: LA_MARSA,
      filters: {},
      limit: 6,
      now: FIXED_NOW,
    });
    expect(results.map((item) => item.event.id)).toContain("evt-jazz-sbs");
  });

  test("a past one-off event is never returned", () => {
    const results = rankEvents(corpus, {
      query: "",
      lang: "en",
      center: LA_MARSA,
      filters: {},
      limit: 30,
      now: new Date("2027-06-01T10:00:00Z"),
    });
    expect(results.length).toBeGreaterThan(0);
    for (const item of results) expect(item.occurrence.end.getTime()).toBeGreaterThan(new Date("2027-06-01T10:00:00Z").getTime());
  });

  test("free filter removes paid events", () => {
    const results = rankEvents(corpus, {
      query: "",
      lang: "fr",
      center: LA_MARSA,
      filters: { freeOnly: true },
      limit: 20,
      now: FIXED_NOW,
    });
    expect(results.length).toBeGreaterThan(0);
    for (const item of results) expect(item.event.price).toBe(0);
  });

  test("events keep a venue and a distance", () => {
    const results = rankEvents(corpus, {
      query: "concert",
      lang: "en",
      center: LA_MARSA,
      filters: {},
      limit: 5,
      now: FIXED_NOW,
    });
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]!.venue).not.toBeNull();
    expect(results[0]!.distanceKm).not.toBeNull();
  });
});

describe("hybrid search", () => {
  test("chunk scores are sorted and bounded", () => {
    const scored = searchChunks(corpus, "seafood restaurant", "place", 10);
    expect(scored.length).toBeGreaterThan(0);
    for (let index = 1; index < scored.length; index += 1) {
      expect(scored[index - 1]!.score).toBeGreaterThanOrEqual(scored[index]!.score);
    }
    expect(scored[0]!.score).toBeLessThanOrEqual(1.0001);
  });
});
