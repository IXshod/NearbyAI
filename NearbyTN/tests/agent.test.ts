import { describe, expect, test } from "bun:test";

import { runAgent } from "../src/agents/orchestrator";
import { planQuery } from "../src/agents/planner";
import { meta, placeDetails, searchAll } from "../src/api/service";

const LA_MARSA = { key: "la_marsa", lat: 36.8783, lon: 10.3247 };

describe("planner", () => {
  test("reads a French query with price, radius and area", () => {
    const plan = planQuery("restaurant pas cher à 2 km près de La Marsa", "fr");
    expect(plan.categories).toContain("restaurant");
    expect(plan.filters.maxPriceLevel).toBe(2);
    expect(plan.filters.maxDistanceKm).toBe(2);
    expect(plan.locationQuery).toBe("la_marsa");
    expect(plan.intent).toBe("places");
  });

  test("reads open now in Arabic", () => {
    const plan = planQuery("مطعم قريب مفتوح الآن", "ar");
    expect(plan.categories).toContain("restaurant");
    expect(plan.filters.openNow).toBe(true);
  });

  test("detects an events question", () => {
    const plan = planQuery("events this weekend", "en");
    expect(plan.intent).toBe("events");
  });

  test("detects a nightclub query", () => {
    const plan = planQuery("boîte de nuit", "fr");
    expect(plan.categories).toContain("nightclub");
  });

  test("a running club is a sport, not a nightclub", () => {
    const plan = planQuery("running club near la marsa", "en");
    expect(plan.categories).toEqual(["sport"]);
  });
});

describe("agent answers", () => {
  test("English: running club near La Marsa", async () => {
    const result = await runAgent({ query: "running club near La Marsa", lang: "en", city: "la_marsa", useLLM: false });
    expect(result.places.some((item) => item.place.id === "marsa-run-club")).toBe(true);
    expect(result.answer.length).toBeGreaterThan(20);
    expect(result.citations.length).toBeGreaterThan(0);
    expect(result.trace.some((step) => step.node === "tool.search_places")).toBe(true);
    expect(result.usedLLM).toBe(false);
  });

  test("French: club de course", async () => {
    const result = await runAgent({ query: "club de course près de La Marsa", lang: "fr", useLLM: false });
    expect(result.lang).toBe("fr");
    expect(result.answer).toContain("Marsa Run Club");
  });

  test("Arabic: café near La Marsa", async () => {
    const result = await runAgent({ query: "مقهى قرب المرسى", lang: "ar", useLLM: false });
    expect(result.answer).toContain("مقهى");
    expect(result.places.length).toBeGreaterThan(0);
  });

  test("events question returns upcoming events with dates", async () => {
    const result = await runAgent({ query: "concert this weekend", lang: "en", useLLM: false });
    expect(result.events.length).toBeGreaterThan(0);
    expect(result.answer.length).toBeGreaterThan(20);
  });

  test("a short follow-up reuses the previous question", async () => {
    const result = await runAgent({
      query: "and a cheaper one",
      lang: "en",
      city: "la_marsa",
      useLLM: false,
      history: [{ role: "user", content: "nightclub near la marsa" }],
    });
    expect(result.trace.some((step) => step.node === "plan.follow_up")).toBe(true);
    expect(result.places.length).toBeGreaterThan(0);
    expect(result.places.every((item) => item.place.priceLevel <= 2)).toBe(true);
    expect(result.places.every((item) => item.place.category === "nightclub")).toBe(true);
  });

  test("browser coordinates beat the selected city", async () => {
    const result = await runAgent({
      query: "restaurant",
      lang: "en",
      city: "tunis_centre",
      location: LA_MARSA,
      useLLM: false,
    });
    expect(result.center.lat).toBeCloseTo(LA_MARSA.lat, 4);
    expect(result.centerLabel).toBe("La Marsa");
  });
});

describe("service", () => {
  test("search returns places plus events", () => {
    const bundle = searchAll({ query: "nightclub", lang: "en", city: "la_marsa", includeEvents: true });
    expect(bundle.places.length).toBeGreaterThan(0);
    expect(bundle.events.length).toBeGreaterThan(0);
    expect(bundle.centerLabel).toBe("La Marsa");
  });

  test("details give seven day rows and upcoming events", () => {
    const details = placeDetails({ placeId: "club-96", lang: "en", city: "la_marsa" });
    expect(details).not.toBeNull();
    expect(details!.weeklyHours.length).toBe(7);
    expect(details!.place.phone).toBeTruthy();
    expect(details!.upcoming.some((item) => item.event.venueId === "club-96")).toBe(true);
  });

  test("unknown place gives null", () => {
    expect(placeDetails({ placeId: "nope", lang: "en" })).toBeNull();
  });

  test("meta is localised, Arabic is right to left", () => {
    const arabic = meta("ar");
    expect(arabic.dir).toBe("rtl");
    expect(arabic.strings["search.button"]).toBeTruthy();
    expect(arabic.categories.length).toBeGreaterThan(8);
    expect(arabic.cities.length).toBeGreaterThan(5);

    const french = meta("fr");
    expect(french.dir).toBe("ltr");
    expect(french.strings["search.button"]).toBe("Rechercher");
  });
});
