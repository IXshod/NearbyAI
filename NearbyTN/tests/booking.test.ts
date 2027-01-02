import { beforeEach, describe, expect, test } from "bun:test";

import { bookingCode, createBooking, findBooking, resetBookings, validateBookingInput } from "../src/bookings";
import { bookableTarget, meta, searchAll } from "../src/api/service";
import { planQuery } from "../src/agents/planner";

const targetName = { en: "Le Club 96", fr: "Le Club 96", ar: "لو كلوب 96" };

const validInput = {
  kind: "place",
  targetId: "club-96",
  name: "  Ali   Ben Salah ",
  phone: "+216 20 123 456",
  people: 2,
  note: "table near the window",
  lang: "fr",
};

describe("booking code", () => {
  test("has the expected shape and avoids look-alike characters", () => {
    for (let index = 0; index < 50; index += 1) {
      const code = bookingCode();
      expect(code).toMatch(/^NBT-[A-HJ-NP-Z2-9]{4}$/);
    }
  });

  test("uses the random source it gets", () => {
    expect(bookingCode(() => 0)).toBe("NBT-AAAA");
  });
});

describe("booking input", () => {
  test("accepts a complete request and tidies the text", () => {
    const checked = validateBookingInput(validInput);
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;
    expect(checked.value.name).toBe("Ali Ben Salah");
    expect(checked.value.lang).toBe("fr");
    expect(checked.value.people).toBe(2);
  });

  test("defaults one person and the English language", () => {
    const checked = validateBookingInput({ kind: "event", targetId: "evt-jazz-sbs", name: "Sara", phone: "12345678" });
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;
    expect(checked.value.people).toBe(1);
    expect(checked.value.lang).toBe("en");
  });

  test("rejects a missing target", () => {
    expect(validateBookingInput({ kind: "place", name: "Ali", phone: "12345678" })).toEqual({ ok: false, error: "target" });
    expect(validateBookingInput({ kind: "day", targetId: "club-96", name: "Ali", phone: "12345678" })).toEqual({
      ok: false,
      error: "target",
    });
  });

  test("rejects a short name", () => {
    expect(validateBookingInput({ ...validInput, name: "A" })).toEqual({ ok: false, error: "name" });
  });

  test("rejects a phone number that cannot be called", () => {
    expect(validateBookingInput({ ...validInput, phone: "12" })).toEqual({ ok: false, error: "phone" });
    expect(validateBookingInput({ ...validInput, phone: "call me" })).toEqual({ ok: false, error: "phone" });
  });

  test("keeps people between 1 and 20", () => {
    expect(validateBookingInput({ ...validInput, people: 0 })).toEqual({ ok: false, error: "people" });
    expect(validateBookingInput({ ...validInput, people: 21 })).toEqual({ ok: false, error: "people" });
  });
});

describe("booking store", () => {
  beforeEach(() => resetBookings());

  test("creates a pending request and finds it by code", async () => {
    const checked = validateBookingInput(validInput);
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;

    const booking = await createBooking(checked.value, targetName, { persist: false });
    expect(booking.status).toBe("pending");
    expect(booking.code.startsWith("NBT-")).toBe(true);
    expect(booking.targetName.en).toBe("Le Club 96");

    const found = await findBooking(booking.code.toLowerCase());
    expect(found?.code).toBe(booking.code);
    expect(found?.name).toBe("Ali Ben Salah");
  });

  test("gives every request its own code", async () => {
    const checked = validateBookingInput(validInput);
    if (!checked.ok) return;
    const codes = new Set<string>();
    for (let index = 0; index < 25; index += 1) {
      const booking = await createBooking(checked.value, targetName, { persist: false });
      codes.add(booking.code);
    }
    expect(codes.size).toBe(25);
  });

  test("returns null for an unknown code", async () => {
    expect(await findBooking("NBT-ZZZZ")).toBeNull();
  });
});

describe("booking intent", () => {
  test("reads an English booking question", () => {
    expect(planQuery("book a table at the jazz club", "en").wantsBooking).toBe(true);
  });

  test("reads a French booking question", () => {
    expect(planQuery("je veux réserver pour la boîte de nuit", "fr").wantsBooking).toBe(true);
  });

  test("reads an Arabic booking question", () => {
    expect(planQuery("أريد حجز مكان قرب المرسى", "ar").wantsBooking).toBe(true);
  });

  test("does not turn a plain search into a booking", () => {
    expect(planQuery("nightclub near la marsa", "en").wantsBooking).toBe(false);
    expect(planQuery("restaurant pas cher", "fr").wantsBooking).toBe(false);
  });
});

describe("hobbies and bookable targets", () => {
  test("meta lists hobbies that have records", () => {
    const data = meta("en");
    expect(data.hobbies.length).toBeGreaterThan(3);
    const running = data.hobbies.find((hobby) => hobby.key === "running");
    expect(running).toBeDefined();
    expect(running!.count).toBeGreaterThan(0);
    expect(running!.tags).toContain("running");
    expect(running!.label).toBe("Running");
  });

  test("labels hobbies in French", () => {
    const running = meta("fr").hobbies.find((hobby) => hobby.key === "running");
    expect(running?.label).toBe("Course");
  });

  test("finds the name of a place and of an event", () => {
    expect(bookableTarget("place", "club-96")?.en).toContain("Club");
    expect(bookableTarget("event", "evt-jazz-sbs")?.en).toBe("Jazz Night");
    expect(bookableTarget("place", "no-such-place")).toBeNull();
    expect(bookableTarget("event", "no-such-event")).toBeNull();
  });

  test("a hobby tag filter keeps only the records of that hobby", () => {
    const result = searchAll({ query: "", lang: "en", city: "la_marsa", filters: { tags: ["padel"] }, limit: 10 });
    expect(result.places.length).toBeGreaterThan(0);
    for (const item of result.places) expect(item.place.tags).toContain("padel");
  });

  test("a hobby word with no category narrows the tags", () => {
    const plan = planQuery("football", "en");
    expect(plan.categories).toEqual([]);
    expect(plan.filters.tags).toContain("football");
  });
});
