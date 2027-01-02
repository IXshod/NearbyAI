import { describeStatus, eventCategoryLabel, formatDateLong, formatClock, formatRating, categoryLabel, priceLabel } from "../lib/i18n";
import { formatDistance } from "../lib/geo";
import type { EventResult, Lang, PlaceResult } from "../types";

const LANG_NAME: Record<Lang, string> = {
  en: "English",
  fr: "French",
  ar: "Arabic",
};

/** Compact, grounded context: one line block per place and per event. */
export function buildContextBlock(
  lang: Lang,
  places: PlaceResult[],
  events: EventResult[],
): string {
  const lines: string[] = [];

  places.forEach((item, index) => {
    const place = item.place;
    const labels = [
      `[P${index + 1}] id=${place.id}`,
      place.name[lang],
      categoryLabel(place.category, lang),
      place.address[lang],
      item.distanceKm !== null ? formatDistance(item.distanceKm, lang) : "distance unknown",
      `${formatRating(place.rating, lang)}/5 (${place.reviews})`,
      `${priceLabel(place.priceLevel, lang)}`,
      describeStatus(item.status, lang),
      `tags: ${place.tags.join(", ")}`,
      `phone: ${place.phone ?? "n/a"}`,
      `website: ${place.website ?? "n/a"}`,
      `source: ${place.source ?? "demo"}`,
    ];
    lines.push(labels.join(" | "));
    lines.push(`  ${place.description[lang]}`);
  });

  events.forEach((item, index) => {
    const event = item.event;
    const when = `${formatDateLong(item.occurrence.start, lang)} ${formatClock(item.occurrence.start, lang)}–${formatClock(
      item.occurrence.end,
      lang,
    )}`;
    const price = event.price === 0 ? "free" : `${event.price} ${event.currency}`;
    lines.push(
      [
        `[E${index + 1}] id=${event.id}`,
        event.title[lang],
        eventCategoryLabel(event.category, lang),
        `venue: ${item.venue?.name[lang] ?? "n/a"}`,
        when,
        price,
        `${formatRating(event.rating, lang)}/5 (${event.reviews})`,
        `venue website: ${item.venue?.website ?? "n/a"}`,
        `schedule: sample data, not a live feed`,
        item.distanceKm !== null ? formatDistance(item.distanceKm, lang) : "distance unknown",
      ].join(" | "),
    );
    lines.push(`  ${event.description[lang]}`);
  });

  return lines.join("\n");
}

/** System prompt: role, task, rules, format, limits (see the prompt engineering chapter). */
export function buildSystemPrompt(lang: Lang): string {
  const language = LANG_NAME[lang];
  return [
    `You are NearbyTN, a natural, helpful AI assistant with live local-place tools for Greater Tunis.`,
    `Answer in ${language}, always.`,
    ``,
    `TASK`,
    `For general conversation, answer the user's question naturally as a real assistant.`,
    `For nearby-place or local-event questions, recommend the nearest useful matches from CONTEXT.`,
    ``,
    `RULES`,
    `1. Use CONTEXT for recommendations, prices, ratings, opening times and local facts. Never invent those facts.`,
    `2. For general knowledge, use your normal knowledge and do not claim that a general fact comes from CONTEXT.`,
    `3. If a question asks for nearby places and CONTEXT has nothing useful, say so in one short sentence and suggest a wider radius.`,
    `4. Cite local recommendations with their tag, for example [P1] or [E2].`,
    `5. Quote the distance, and the rating or the open state only when CONTEXT gives one.`,
    `6. Keep the closest places first.`,
    `7. For an event, give the date, the time and the price. Say that the event schedule is sample data. Never say that an event is open or closed.`,
    `8. Write every word in the answer language, including headings. Do not use the English word "Events" in another language.`,
    `9. Use the conversation history to maintain context across turns.`,
    `10. Copy the open or closed state and the weekday exactly as CONTEXT writes them. Never add or change a weekday.`,
    `11. Booking: if CONTEXT gives a website for the place or the venue, tell the user to reserve on that official website. If CONTEXT gives no website, say that the user can send a booking request in this app and will get a code. Never say that a booking is confirmed.`,
    ``,
    `FORMAT`,
    `- For general conversation, write directly and naturally; ask a clarifying question when needed.`,
    `- For nearby-place recommendations, open with the area and number of matches, then use a numbered list.`,
    `- If CONTEXT has events, add the events numbered E1, E2…`,
    `- Maximum 160 words for a normal answer. No tables, no markdown headings.`,
    ``,
    `LIMITS`,
    `- Do not give medical, legal or safety advice.`,
    `- Do not claim that you made a reservation. The app can only send a request.`,
  ].join("\n");
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export function buildUserPrompt(
  lang: Lang,
  question: string,
  context: string,
  area: string,
  history: ChatTurn[] = [],
): string {
  const conversation = history.length
    ? [
        `CONVERSATION SO FAR`,
        ...history.map((turn) => `${turn.role === "user" ? "User" : "Assistant"}: ${turn.content}`),
        ``,
      ].join("\n")
    : "";

  return [
    conversation,
    `User question: ${question}`,
    `Reference area: ${area}`,
    ``,
    `CONTEXT`,
    context || "(empty)",
    ``,
    `Write the answer in ${LANG_NAME[lang]}.`,
  ]
    .filter(Boolean)
    .join("\n");
}
