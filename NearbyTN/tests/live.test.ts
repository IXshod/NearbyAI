import { describe, expect, test } from "bun:test";

import {
  categoryFromTypes,
  mapGooglePlace,
  priceLevelFromGoogle,
  toPlaceResults,
  type GooglePlace,
} from "../src/live/google";
import type { PlaceResult } from "../src/types";

const nightclub: GooglePlace = {
  id: "ChIJtest123",
  displayName: { text: "Salon Rouge" },
  formattedAddress: "12 Rue de la Liberté, La Marsa",
  location: { latitude: 36.8788, longitude: 10.3242 },
  rating: 4.4,
  userRatingCount: 321,
  priceLevel: "PRICE_LEVEL_MODERATE",
  types: ["night_club", "bar", "point_of_interest", "establishment"],
  nationalPhoneNumber: "+216 71 000 000",
  websiteUri: "https://example.tn",
  currentOpeningHours: {
    openNow: true,
    weekdayDescriptions: ["Monday: 6:00 PM – 2:00 AM", "Tuesday: Closed"],
  },
};

describe("live Google mapping", () => {
  test("maps a nightclub record to our model", () => {
    const place = mapGooglePlace(nightclub, "en");
    expect(place).not.toBeNull();
    expect(place!.id).toBe("google:ChIJtest123");
    expect(place!.name.en).toBe("Salon Rouge");
    expect(place!.category).toBe("nightclub");
    expect(place!.source).toBe("google");
    expect(place!.openNow).toBe(true);
    expect(place!.rating).toBe(4.4);
    expect(place!.reviews).toBe(321);
    expect(place!.priceLevel).toBe(2);
    expect(place!.tags).not.toContain("establishment");
    expect(place!.hoursNote?.en).toContain("6:00 PM");
  });

  test("rejects a record without a name or a position", () => {
    expect(mapGooglePlace({ id: "x" }, "fr")).toBeNull();
    expect(mapGooglePlace({ ...nightclub, location: undefined }, "fr")).toBeNull();
  });

  test("maps Google types to our categories", () => {
    expect(categoryFromTypes(["restaurant", "food"])).toBe("restaurant");
    expect(categoryFromTypes(["cafe"])).toBe("cafe");
    expect(categoryFromTypes(["museum"])).toBe("culture");
    expect(categoryFromTypes(["park"])).toBe("outdoor");
    expect(categoryFromTypes(["gym"])).toBe("sport");
    expect(categoryFromTypes(["unknown_type"])).toBe("activity");
  });

  test("maps price levels", () => {
    expect(priceLevelFromGoogle("PRICE_LEVEL_FREE")).toBe(0);
    expect(priceLevelFromGoogle("PRICE_LEVEL_INEXPENSIVE")).toBe(1);
    expect(priceLevelFromGoogle("PRICE_LEVEL_VERY_EXPENSIVE")).toBe(3);
    expect(priceLevelFromGoogle(undefined)).toBe(2);
  });

  test("turns live records into ranked results with distance", () => {
    const place = mapGooglePlace(nightclub, "en")!;
    const results: PlaceResult[] = toPlaceResults([place], { lat: 36.8783, lon: 10.3247 });
    expect(results.length).toBe(1);
    expect(results[0]!.status.live).toBe(true);
    expect(results[0]!.status.open).toBe(true);
    expect(results[0]!.distanceKm).toBeLessThan(0.2);
    expect(results[0]!.score).toBeGreaterThan(0.9);
  });
});
