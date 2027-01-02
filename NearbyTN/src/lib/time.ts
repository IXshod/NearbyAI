import type { DayKey, Hours, Occurrence, OpenInfo, Schedule } from "../types";
import { DAY_KEYS } from "../types";

/** Tunisia uses UTC+1 all year. */
export const TUNIS_OFFSET_MINUTES = 60;

export interface TunisNow {
  date: Date;
  dayKey: DayKey;
  /** minutes since local midnight */
  minutes: number;
  dateISO: string;
  /** 0 = Monday … 6 = Sunday */
  dayIndex: number;
}

const WEEKDAY_TO_DAY: Record<string, DayKey> = {
  Mon: "mon",
  Tue: "tue",
  Wed: "wed",
  Thu: "thu",
  Fri: "fri",
  Sat: "sat",
  Sun: "sun",
};

export function dayKeyOf(date: Date): DayKey {
  const name = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Tunis",
    weekday: "short",
  }).format(date);
  return WEEKDAY_TO_DAY[name] ?? "mon";
}

export function nowInTunis(date: Date = new Date()): TunisNow {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Tunis",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  const dayKey = WEEKDAY_TO_DAY[get("weekday")] ?? "mon";
  const dateISO = `${get("year")}-${get("month")}-${get("day")}`;
  return {
    date,
    dayKey,
    minutes: hour * 60 + minute,
    dateISO,
    dayIndex: DAY_KEYS.indexOf(dayKey),
  };
}

export function parseWindow(window: string | undefined): { start: number; end: number } | null {
  if (!window) return null;
  const match = window.match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const start = Number(match[1]) * 60 + Number(match[2]);
  let end = Number(match[3]) * 60 + Number(match[4]);
  if (end === 0) end = 24 * 60;
  if (end <= start) end += 24 * 60; // closes after midnight
  return { start, end };
}

export function windowForDay(hours: Hours, day: DayKey): string | null {
  if (hours.closed?.includes(day)) return null;
  const specific = hours[day];
  if (specific === null) return null;
  return specific ?? hours.all ?? null;
}

const pad = (value: number) => String(value).padStart(2, "0");

export function minutesToHHMM(minutes: number): string {
  const wrapped = ((minutes % 1440) + 1440) % 1440;
  return `${pad(Math.floor(wrapped / 60))}:${pad(wrapped % 60)}`;
}

/** Tell if a place is open now, when it closes, and when it opens next. */
export function getOpenInfo(hours: Hours, now: TunisNow): OpenInfo {
  const todayWindow = parseWindow(windowForDay(hours, now.dayKey) ?? undefined);
  if (todayWindow && now.minutes >= todayWindow.start && now.minutes < todayWindow.end) {
    return { open: true, closesAt: minutesToHHMM(todayWindow.end) };
  }

  // Window from yesterday that runs after midnight.
  const yesterday = DAY_KEYS[(now.dayIndex + 6) % 7] as DayKey;
  const yesterdayWindow = parseWindow(windowForDay(hours, yesterday) ?? undefined);
  if (yesterdayWindow && yesterdayWindow.end > 24 * 60 && now.minutes < yesterdayWindow.end - 24 * 60) {
    return { open: true, closesAt: minutesToHHMM(yesterdayWindow.end) };
  }

  if (todayWindow && now.minutes < todayWindow.start) {
    return { open: false, opensDayOffset: 0, opensAt: minutesToHHMM(todayWindow.start) };
  }

  for (let offset = 1; offset <= 7; offset += 1) {
    const day = DAY_KEYS[(now.dayIndex + offset) % 7] as DayKey;
    const window = parseWindow(windowForDay(hours, day) ?? undefined);
    if (window) {
      return { open: false, opensDayOffset: offset, opensAt: minutesToHHMM(window.start) };
    }
  }
  return { open: false };
}

/** Build the local Date for a Tunis wall-clock time. */
export function tunisDate(dateISO: string, time: string): Date {
  const [year = 1970, month = 1, day = 1] = dateISO.split("-").map(Number);
  const [hour = 0, minute = 0] = time.split(":").map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour, minute) - TUNIS_OFFSET_MINUTES * 60_000);
}

function dateISOOf(date: Date): string {
  const shifted = new Date(date.getTime() + TUNIS_OFFSET_MINUTES * 60_000);
  return shifted.toISOString().slice(0, 10);
}

/** Next run of a schedule: weekly, or a single dated event. Null when it is over. */
export function nextOccurrence(schedule: Schedule, now: Date = new Date()): Occurrence | null {
  if (schedule.kind === "once") {
    const start = tunisDate(schedule.date, schedule.start);
    let end = tunisDate(schedule.date, schedule.end);
    if (end <= start) end = new Date(end.getTime() + 24 * 60 * 60 * 1000);
    if (end.getTime() < now.getTime()) return null;
    return { start, end, live: now >= start && now < end };
  }

  const startMinutes = parseWindow(`${schedule.start}-${schedule.end}`);
  if (!startMinutes) return null;
  const durationMs = (startMinutes.end - startMinutes.start) * 60_000;
  const todayISO = dateISOOf(now);
  const [year = 1970, month = 1, day = 1] = todayISO.split("-").map(Number);

  for (let offset = 0; offset <= 8; offset += 1) {
    const candidateISO = dateISOOf(new Date(Date.UTC(year, month - 1, day + offset, 12)));
    const dayKey = dayKeyOf(tunisDate(candidateISO, "12:00"));
    if (!schedule.days.includes(dayKey)) continue;
    const start = tunisDate(candidateISO, schedule.start);
    const end = new Date(start.getTime() + durationMs);
    if (end.getTime() <= now.getTime()) continue;
    return { start, end, live: now >= start && now < end };
  }
  return null;
}

export function formatClock(time: string): string {
  return time;
}
