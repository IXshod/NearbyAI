import { readFileSync } from "node:fs";
import { join } from "node:path";

import { chunkText, tokenize } from "../lib/text";
import { categoryLabel, eventCategoryLabel, priceLabel, tagLabel } from "../lib/i18n";
import { DAY_LABELS } from "../lib/i18n";
import { DAY_KEYS, LANGS } from "../types";
import type { CityRecord, EventRecord, Lang, Place } from "../types";
import { embed } from "./embeddings";

export interface CorpusChunk {
  id: string;
  kind: "place" | "event";
  refId: string;
  lang: Lang;
  field: string;
  text: string;
  tokens: string[];
  vector: Float32Array;
}

export interface Corpus {
  chunks: CorpusChunk[];
  places: Map<string, Place>;
  events: Map<string, EventRecord>;
  cities: CityRecord[];
  idf: Map<string, number>;
  avgLength: number;
}

const DATA_DIR = join(import.meta.dir, "..", "..", "data");

const readJson = <T>(file: string): T =>
  JSON.parse(readFileSync(join(DATA_DIR, file), "utf8")) as T;

export function loadPlaces(): Place[] {
  return readJson<Place[]>("places.json");
}

export function loadEvents(): EventRecord[] {
  return readJson<EventRecord[]>("events.json");
}

export function loadCities(): CityRecord[] {
  return readJson<CityRecord[]>("locations.json");
}

function hoursSentence(place: Place, lang: Lang): string {
  const open = place.hours.all ?? "";
  const closed = place.hours.closed ?? [];
  const closedText =
    closed.length === 0
      ? ""
      : ` ${lang === "fr" ? "Fermé" : lang === "ar" ? "مغلق" : "Closed"}: ${closed
          .map((day) => DAY_LABELS[day][lang])
          .join(", ")}.`;
  return `${lang === "fr" ? "Ouvert" : lang === "ar" ? "مفتوح" : "Open"} ${open}.${closedText}`;
}

function renderPlace(place: Place, city: CityRecord | undefined, lang: Lang): string {
  const name = place.name[lang];
  const cityName = city?.name[lang] ?? place.city;
  const tags = place.tags.map((tag) => tagLabel(tag, lang)).join(", ");
  const rating = `${place.rating.toFixed(1)}/5 (${place.reviews})`;
  const price = priceLabel(place.priceLevel, lang);
  return [
    `${name}.`,
    `${categoryLabel(place.category, lang)}.`,
    `${cityName}.`,
    place.description[lang],
    `${place.address[lang]}.`,
    `${tags}.`,
    `${rating}.`,
    `${price}.`,
    hoursSentence(place, lang),
  ].join(" ");
}

function renderEvent(event: EventRecord, venue: Place | undefined, city: CityRecord | undefined, lang: Lang): string {
  const title = event.title[lang];
  const venueName = venue?.name[lang] ?? "";
  const cityName = city?.name[lang] ?? "";
  const when =
    event.schedule.kind === "once"
      ? `${event.schedule.date} ${event.schedule.start}-${event.schedule.end}`
      : `${event.schedule.days.map((day) => DAY_LABELS[day][lang]).join(", ")} ${event.schedule.start}-${event.schedule.end}`;
  const price =
    event.price === 0
      ? lang === "fr" ? "Gratuit" : lang === "ar" ? "مجاني" : "Free"
      : `${event.price} ${event.currency}`;
  return [
    `${title}.`,
    `${eventCategoryLabel(event.category, lang)}.`,
    venueName ? `${lang === "fr" ? "à" : lang === "ar" ? "في" : "at"} ${venueName}, ${cityName}.` : cityName,
    event.description[lang],
    when ? `${when}.` : "",
    price ? `${price}.` : "",
    `${event.rating.toFixed(1)}/5 (${event.reviews}).`,
    event.tags.map((tag) => tagLabel(tag, lang)).join(", ") + ".",
  ]
    .filter(Boolean)
    .join(" ");
}

function computeIdf(chunks: CorpusChunk[]): { idf: Map<string, number>; avgLength: number } {
  const df = new Map<string, number>();
  let total = 0;
  for (const chunk of chunks) {
    total += chunk.tokens.length;
    for (const token of new Set(chunk.tokens)) df.set(token, (df.get(token) ?? 0) + 1);
  }
  const idf = new Map<string, number>();
  const n = Math.max(1, chunks.length);
  for (const [token, count] of df) {
    idf.set(token, Math.log(1 + (n - count + 0.5) / (count + 0.5)));
  }
  return { idf, avgLength: chunks.length === 0 ? 0 : total / chunks.length };
}

/** Build the chunked, embedded corpus from the JSON data files. */
export function buildCorpus(
  places: Place[] = loadPlaces(),
  events: EventRecord[] = loadEvents(),
  cities: CityRecord[] = loadCities(),
): Corpus {
  const cityByKey = new Map(cities.map((city) => [city.key, city]));
  const placeById = new Map(places.map((place) => [place.id, place]));
  const chunks: CorpusChunk[] = [];

  for (const place of places) {
    const city = cityByKey.get(place.city);
    for (const lang of LANGS) {
      const text = renderPlace(place, city, lang);
      chunkText(text, 360, 60).forEach((part, index) => {
        chunks.push({
          id: `place:${place.id}:${lang}:${index}`,
          kind: "place",
          refId: place.id,
          lang,
          field: "profile",
          text: part,
          tokens: tokenize(part),
          vector: embed(part),
        });
      });
    }
  }

  for (const event of events) {
    const venue = placeById.get(event.venueId);
    const city = venue ? cityByKey.get(venue.city) : undefined;
    for (const lang of LANGS) {
      const text = renderEvent(event, venue, city, lang);
      chunkText(text, 360, 60).forEach((part, index) => {
        chunks.push({
          id: `event:${event.id}:${lang}:${index}`,
          kind: "event",
          refId: event.id,
          lang,
          field: "event",
          text: part,
          tokens: tokenize(part),
          vector: embed(part),
        });
      });
    }
  }

  const { idf, avgLength } = computeIdf(chunks);
  return {
    chunks,
    places: placeById,
    events: new Map(events.map((event) => [event.id, event])),
    cities,
    idf,
    avgLength,
  };
}
