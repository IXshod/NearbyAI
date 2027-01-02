export type Lang = "en" | "fr" | "ar";

export type Localized = Record<Lang, string>;

export const LANGS: Lang[] = ["en", "fr", "ar"];

export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export const DAY_KEYS: DayKey[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** Opening hours. `all` is the default window, a day key overrides it, `closed` removes a day. */
export interface Hours {
  all?: string;
  mon?: string;
  tue?: string;
  wed?: string;
  thu?: string;
  fri?: string;
  sat?: string;
  sun?: string;
  closed?: DayKey[];
}

export type PlaceCategory =
  | "restaurant"
  | "cafe"
  | "nightclub"
  | "bar"
  | "sport"
  | "culture"
  | "market"
  | "wellness"
  | "outdoor"
  | "kids"
  | "activity";

export interface Place {
  id: string;
  name: Localized;
  category: PlaceCategory;
  city: string;
  lat: number;
  lon: number;
  description: Localized;
  address: Localized;
  rating: number;
  reviews: number;
  ratingBreakdown?: Record<string, number>;
  priceLevel: number;
  tags: string[];
  features: string[];
  phone?: string;
  website?: string;
  hours: Hours;
  /** "demo" is the local dataset, "google" and "osm" are live records. */
  source?: "demo" | "google" | "osm";
  /** Live open state, when the source gives one directly. */
  openNow?: boolean;
  /** Localised opening hours text, for sources that send text instead of windows. */
  hoursNote?: Localized;
}

export interface WeeklySchedule {
  kind: "weekly";
  days: DayKey[];
  start: string;
  end: string;
}

export interface OneOffSchedule {
  kind: "once";
  date: string; // YYYY-MM-DD, Tunis local date
  start: string;
  end: string;
}

export type Schedule = WeeklySchedule | OneOffSchedule;

export interface EventRecord {
  id: string;
  title: Localized;
  venueId: string;
  category: string;
  description: Localized;
  rating: number;
  reviews: number;
  price: number;
  currency: string;
  schedule: Schedule;
  tags: string[];
}

export interface CityRecord {
  key: string;
  lat: number;
  lon: number;
  name: Localized;
  aliases: string[];
}

export interface Coordinates {
  lat: number;
  lon: number;
}

export interface OpenInfo {
  open: boolean;
  /** HH:MM when the place closes today, if open */
  closesAt?: string;
  /** Localized-ready next opening description parts */
  opensDayOffset?: number;
  opensAt?: string;
  /** True when the state comes from a live source, not the demo hours table. */
  live?: boolean;
  /** The source gives hours text but no open or closed state. */
  unknown?: boolean;
  /** Opening hours text from the live source. */
  note?: Localized;
}

export interface Occurrence {
  start: Date;
  end: Date;
  /** true when now is between start and end */
  live: boolean;
}

export interface SearchFilters {
  categories?: string[];
  eventCategories?: string[];
  tags?: string[];
  maxDistanceKm?: number;
  minRating?: number;
  maxPriceLevel?: number;
  freeOnly?: boolean;
  openNow?: boolean;
  windowDays?: number;
}

/** How the user can book this record. */
export interface BookingOption {
  mode: "website" | "inapp";
  url?: string;
  phone?: string;
}

export interface PlaceResult {
  kind: "place";
  place: Place;
  distanceKm: number | null;
  status: OpenInfo;
  relevance: number;
  score: number;
  snippet: string;
  matchedOn: string[];
  booking?: BookingOption;
}

export interface EventResult {
  kind: "event";
  event: EventRecord;
  venue: Place | null;
  distanceKm: number | null;
  occurrence: Occurrence;
  relevance: number;
  score: number;
  snippet: string;
  /** The schedule comes from the sample dataset, not a live feed. */
  sample?: boolean;
  booking?: BookingOption;
}

export interface SearchRequest {
  query: string;
  lang?: Lang;
  location?: Coordinates | null;
  city?: string | null;
  filters?: SearchFilters;
  limit?: number;
}

export interface EventRequest {
  query?: string;
  lang?: Lang;
  location?: Coordinates | null;
  city?: string | null;
  filters?: SearchFilters;
  limit?: number;
}

export interface TraceStep {
  node: string;
  detail: string;
  ok: boolean;
}

export interface AgentAnswer {
  answer: string;
  lang: Lang;
  plan: string[];
  trace: TraceStep[];
  center: Coordinates;
  centerLabel: string;
  places: PlaceResult[];
  events: EventResult[];
  citations: string[];
  usedLLM: boolean;
}

/** A booking request. The venue confirms by phone; the app only records the request. */
export interface Booking {
  code: string;
  status: "pending" | "confirmed" | "cancelled";
  kind: "place" | "event";
  targetId: string;
  targetName: Localized;
  name: string;
  phone: string;
  people: number;
  note?: string;
  lang: Lang;
  createdAt: string;
}

export interface PlaceDetails {
  place: Place;
  distanceKm: number | null;
  status: OpenInfo;
  weeklyHours: { day: DayKey; window: string | null }[];
  upcoming: EventResult[];
}
