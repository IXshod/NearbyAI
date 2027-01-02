import { describe, expect, test } from "bun:test";

import { formatDistance, haversineKm, isValidCoordinates } from "../src/lib/geo";
import { getOpenInfo, nextOccurrence, parseWindow, tunisDate } from "../src/lib/time";
import type { DayKey, TunisNow } from "../src/lib/time";
import type { Hours } from "../src/types";

const DAYS: DayKey[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

const at = (dayIndex: number, minutes: number): TunisNow => ({
  date: new Date("2026-12-08T10:00:00Z"),
  dayKey: DAYS[dayIndex] as DayKey,
  minutes,
  dateISO: "2026-12-08",
  dayIndex,
});

describe("distance", () => {
  test("La Marsa to Sidi Bou Said is about 3 km", () => {
    const km = haversineKm({ lat: 36.8783, lon: 10.3247 }, { lat: 36.8703, lon: 10.3419 });
    expect(km).toBeGreaterThan(1.5);
    expect(km).toBeLessThan(3.5);
  });

  test("same point is zero", () => {
    expect(haversineKm({ lat: 36.8, lon: 10.18 }, { lat: 36.8, lon: 10.18 })).toBeCloseTo(0, 6);
  });

  test("rejects impossible coordinates", () => {
    expect(isValidCoordinates({ lat: 91, lon: 10 })).toBe(false);
    expect(isValidCoordinates({ lat: 36.8, lon: 10.1 })).toBe(true);
    expect(isValidCoordinates(null)).toBe(false);
  });

  test("formats distance per language", () => {
    expect(formatDistance(2.4, "en")).toBe("2.4 km");
    expect(formatDistance(0.85, "en")).toBe("850 m");
    expect(formatDistance(2.4, "fr")).toContain("km");
    expect(formatDistance(3, "ar")).toContain("كم");
  });
});

describe("opening hours", () => {
  test("handles a window that passes midnight", () => {
    expect(parseWindow("23:00-04:00")).toEqual({ start: 1380, end: 1680 });
    expect(parseWindow("12:00-24:00")).toEqual({ start: 720, end: 1440 });
    expect(parseWindow("bad")).toBeNull();
  });

  test("nightclub is open at 23:30 on Friday", () => {
    const hours: Hours = { all: "23:00-04:00", closed: ["mon", "tue", "wed", "sun"] };
    const info = getOpenInfo(hours, at(4, 23 * 60 + 30));
    expect(info.open).toBe(true);
    expect(info.closesAt).toBe("04:00");
  });

  test("nightclub is closed at 05:00 but opens again at 23:00", () => {
    const hours: Hours = { all: "23:00-04:00", closed: ["mon", "tue", "wed", "sun"] };
    const info = getOpenInfo(hours, at(4, 5 * 60));
    expect(info.open).toBe(false);
    expect(info.opensAt).toBe("23:00");
    expect(info.opensDayOffset).toBe(0);
  });

  test("restaurant closed on Monday points to Tuesday", () => {
    const hours: Hours = { all: "12:00-23:30", closed: ["mon"] };
    const info = getOpenInfo(hours, at(0, 19 * 60));
    expect(info.open).toBe(false);
    expect(info.opensAt).toBe("12:00");
    expect(info.opensDayOffset).toBe(1);
  });

  test("restaurant open at lunch", () => {
    const hours: Hours = { all: "12:00-23:30", closed: ["mon"] };
    const info = getOpenInfo(hours, at(1, 13 * 60));
    expect(info.open).toBe(true);
    expect(info.closesAt).toBe("23:30");
  });
});

describe("event occurrences", () => {
  const now = new Date("2026-12-08T10:00:00Z"); // Tuesday

  test("weekly event lands on its next day", () => {
    const occurrence = nextOccurrence(
      { kind: "weekly", days: ["thu"], start: "21:00", end: "23:30" },
      now,
    );
    expect(occurrence).not.toBeNull();
    const weekday = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Tunis",
      weekday: "short",
    }).format(occurrence!.start);
    expect(weekday).toBe("Thu");
    expect(occurrence!.end.getTime() - occurrence!.start.getTime()).toBe(2.5 * 60 * 60 * 1000);
  });

  test("one-off event in the past is skipped", () => {
    expect(
      nextOccurrence({ kind: "once", date: "2026-01-01", start: "20:00", end: "22:00" }, now),
    ).toBeNull();
  });

  test("one-off event in the future is kept", () => {
    const occurrence = nextOccurrence(
      { kind: "once", date: "2026-12-19", start: "19:00", end: "22:30" },
      now,
    );
    expect(occurrence).not.toBeNull();
    expect(occurrence!.start.getTime()).toBe(tunisDate("2026-12-19", "19:00").getTime());
  });
});
