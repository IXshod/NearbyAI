import { describe, expect, test } from "bun:test";

import { describeStatus, categoryLabel, priceLabel, t } from "../src/lib/i18n";

describe("status text", () => {
  test("uses the right weekday for a later opening", () => {
    const text = describeStatus({ open: false, opensAt: "23:00", opensDayOffset: 2 }, "en", "wed");
    expect(text).toContain("Friday");
    expect(text).toContain("23:00");
  });

  test("says open until a time", () => {
    expect(describeStatus({ open: true, closesAt: "23:30" }, "en", "wed")).toContain("23:30");
  });

  test("is localised in Arabic", () => {
    const text = describeStatus({ open: true, closesAt: "04:00" }, "ar", "fri");
    expect(text).toContain("مفتوح");
  });
});

describe("labels", () => {
  test("category and price labels exist in three languages", () => {
    expect(categoryLabel("nightclub", "fr")).toBe("Boîte de nuit");
    expect(categoryLabel("nightclub", "ar")).toBe("ملهى ليلي");
    expect(categoryLabel("mystery", "en")).toBe("mystery");
    expect(priceLabel(0, "en")).toBe("Free");
    expect(priceLabel(3, "fr")).toBe("Haut de gamme");
  });

  test("answer strings fill their variables", () => {
    expect(t("fr", "cards.reviews", { n: 812 })).toBe("812 avis");
    expect(t("en", "results.countOne", { n: 1, radius: "8 km" })).toBe("1 result within 8 km");
  });
});
