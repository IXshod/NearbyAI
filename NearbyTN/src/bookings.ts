import { join } from "node:path";

import type { Booking, Localized } from "./types";

const FILE = join(import.meta.dir, "..", "data", "bookings.json");
/** No I, O, 0 or 1: they are easy to mix up when a person reads a code. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

let cache: Booking[] | null = null;

export interface BookingInput {
  kind?: string;
  targetId?: string;
  name?: string;
  phone?: string;
  people?: number;
  note?: string;
  lang?: string;
}

export interface BookingValues {
  kind: "place" | "event";
  targetId: string;
  name: string;
  phone: string;
  people: number;
  note?: string;
  lang: Booking["lang"];
}

export type Validation =
  | { ok: true; value: BookingValues }
  | { ok: false; error: "target" | "name" | "phone" | "people" };

/** Short code a person can read on the phone, for example NBT-7K2Q. */
export function bookingCode(random: () => number = Math.random): string {
  let out = "";
  for (let index = 0; index < 4; index += 1) {
    const pick = Math.min(ALPHABET.length - 1, Math.floor(random() * ALPHABET.length));
    out += ALPHABET[pick];
  }
  return `NBT-${out}`;
}

export function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

export function validateBookingInput(input: BookingInput | null): Validation {
  if (!input || typeof input !== "object") return { ok: false, error: "target" };
  const kind = input.kind === "event" ? "event" : input.kind === "place" ? "place" : null;
  if (!kind || typeof input.targetId !== "string" || input.targetId.trim().length === 0) {
    return { ok: false, error: "target" };
  }

  const name = typeof input.name === "string" ? input.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 60) return { ok: false, error: "name" };

  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const digits = phone.replace(/\D/g, "");
  if (!/^[0-9 +().-]{6,24}$/.test(phone) || digits.length < 6 || digits.length > 15) {
    return { ok: false, error: "phone" };
  }

  const people = Math.round(Number(input.people ?? 1));
  if (!Number.isFinite(people) || people < 1 || people > 20) return { ok: false, error: "people" };

  const note = typeof input.note === "string" ? input.note.trim().slice(0, 200) : undefined;
  const lang = input.lang === "fr" || input.lang === "ar" ? input.lang : "en";

  return {
    ok: true,
    value: { kind, targetId: input.targetId.trim(), name, phone, people, note: note || undefined, lang },
  };
}

async function readStore(): Promise<Booking[]> {
  if (cache) return cache;
  try {
    const file = Bun.file(FILE);
    const data = await file.exists() ? await file.json() : [];
    cache = Array.isArray(data) ? (data as Booking[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

/** Add a pending request. The venue confirms by phone; the app does not book by itself. */
export async function createBooking(
  values: BookingValues,
  targetName: Localized,
  options: { persist?: boolean } = {},
): Promise<Booking> {
  const list = await readStore();
  let code = bookingCode();
  for (let attempt = 0; attempt < 50 && list.some((item) => item.code === code); attempt += 1) {
    code = bookingCode();
  }

  const booking: Booking = {
    code,
    status: "pending",
    kind: values.kind,
    targetId: values.targetId,
    targetName,
    name: values.name,
    phone: values.phone,
    people: values.people,
    note: values.note,
    lang: values.lang,
    createdAt: new Date().toISOString(),
  };

  list.push(booking);
  cache = list;
  if (options.persist !== false) {
    try {
      await Bun.write(FILE, `${JSON.stringify(list, null, 2)}\n`);
    } catch {
      // The code stays valid for this run even if the disk is read only.
    }
  }
  return booking;
}

export async function findBooking(code: string): Promise<Booking | null> {
  const wanted = normalizeCode(code);
  return (await readStore()).find((item) => item.code === wanted) ?? null;
}

export async function listBookings(): Promise<Booking[]> {
  return [...(await readStore())];
}

/** Test helper: start from a known list, and keep the data file away. */
export function resetBookings(seed: Booking[] = []): void {
  cache = seed;
}
