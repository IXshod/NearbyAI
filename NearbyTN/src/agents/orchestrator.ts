import { config } from "../config";
import { formatDistance } from "../lib/geo";
import {
  categoryLabel,
  describeStatus,
  eventCategoryLabel,
  formatClock,
  formatCount,
  formatDateLong,
  formatRating,
  t,
} from "../lib/i18n";
import { nowInTunis } from "../lib/time";
import { getCorpus, resolveCenter } from "../api/service";
import type { AgentAnswer, Coordinates, EventResult, Lang, PlaceResult, SearchFilters, TraceStep } from "../types";
import { generateGroundedAnswer } from "./llm";
import { describePlan, planQuery } from "./planner";
import { buildContextBlock, type ChatTurn } from "./prompts";
import { toolPlaceDetails, toolSearchPlaces, toolUpcomingEvents, type AgentContext } from "./tools";

export interface AgentInput {
  query: string;
  lang?: Lang;
  location?: Coordinates | null;
  city?: string | null;
  filters?: SearchFilters;
  useLLM?: boolean;
  /** Live Google records. They replace the local places in the answer when present. */
  livePlaces?: PlaceResult[];
  /** Earlier chat turns, oldest first. They only help the model read a follow-up question. */
  history?: { role: "user" | "assistant"; content: string }[];
  /** General conversation should not trigger place or event retrieval. */
  generalConversation?: boolean;
}

function previousQuestion(history: ChatTurn[]): string {
  return [...history].reverse().find((turn) => turn.role === "user")?.content ?? "";
}

/** "what about a cheaper one?" needs the previous question to make sense. */
function isFollowUp(query: string, plan: ReturnType<typeof planQuery>): boolean {
  const words = query.split(/\s+/).filter(Boolean);
  return words.length > 0 && words.length <= 7 && plan.categories.length === 0 && plan.locationQuery === null;
}

function formatWhen(item: EventResult, lang: Lang): string {
  return `${formatDateLong(item.occurrence.start, lang)} · ${formatClock(item.occurrence.start, lang)}–${formatClock(
    item.occurrence.end,
    lang,
  )}`;
}

function eventPrice(item: EventResult, lang: Lang): string {
  return item.event.price === 0
    ? t(lang, "events.free")
    : `${formatCount(item.event.price, lang)} ${item.event.currency}`;
}

/** Deterministic answer, used when no language model is configured or the call fails. */
export function composeLocalAnswer(
  lang: Lang,
  area: string,
  places: PlaceResult[],
  events: EventResult[],
): string {
  const dayKey = nowInTunis().dayKey;
  const lines: string[] = [];

  if (places.length > 0) {
    lines.push(
      t(lang, places.length === 1 ? "answer.introOne" : "answer.intro", { n: places.length, area }),
    );
    places.forEach((item, index) => {
      const place = item.place;
      const distance = item.distanceKm !== null ? formatDistance(item.distanceKm, lang) : "";
      const bits = [
        `${index + 1}. ${place.name[lang]}`,
        categoryLabel(place.category, lang),
        distance,
        `${formatRating(place.rating, lang)}/5 (${t(lang, "cards.reviews", { n: formatCount(place.reviews, lang) })})`,
        describeStatus(item.status, lang, dayKey),
      ].filter(Boolean);
      lines.push(bits.join(" · "));
      lines.push(`   ${place.address[lang]}`);
    });
  }

  if (events.length > 0) {
    if (lines.length > 0) lines.push("");
    lines.push(t(lang, "answer.eventsIntro", { area }));
    events.forEach((item, index) => {
      const venue = item.venue ? ` — ${item.venue.name[lang]}` : "";
      const live = item.occurrence.live ? ` · ${t(lang, "events.live")}` : "";
      lines.push(
        `E${index + 1}. ${item.event.title[lang]} · ${eventCategoryLabel(item.event.category, lang)} · ${formatWhen(
          item,
          lang,
        )}${venue} · ${eventPrice(item, lang)} · ${formatRating(item.event.rating, lang)}/5${live}`,
      );
    });
  }

  if (lines.length === 0) lines.push(t(lang, "results.none"));
  lines.push("");
  lines.push(t(lang, "answer.note"));
  return lines.join("\n");
}

/** Models sometimes add markdown. The interface shows plain text, so remove the markers. */
function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/^#{1,6}\s*/gm, "")
    .trim();
}

export async function runAgent(input: AgentInput): Promise<AgentAnswer> {
  const lang = input.lang ?? "en";
  const query = (input.query ?? "").trim();
  const trace: TraceStep[] = [];
  const plan = planQuery(query, lang, input.filters ?? {});
  const history = input.history ?? [];
  const previous = previousQuestion(history);
  const followUp = Boolean(previous) && isFollowUp(query, plan);
  const retrievalQuery = followUp ? `${previous} ${query}` : query;

  if (followUp) {
    // Carry the topic and the area of the previous question, then add the new constraint.
    const previousPlan = planQuery(previous, lang);
    if (plan.categories.length === 0 && previousPlan.categories.length > 0) {
      plan.categories = [...previousPlan.categories];
      plan.filters.categories = plan.categories;
    }
    if (!plan.locationQuery && previousPlan.locationQuery) {
      plan.locationQuery = previousPlan.locationQuery;
      plan.locationHint = previousPlan.locationHint;
    }
    trace.push({
      node: "plan.follow_up",
      detail: `retrieval query: "${retrievalQuery}"`,
      ok: true,
    });
  }

  const resolved = resolveCenter({ location: input.location, city: input.city ?? plan.locationQuery, lang });
  const center: Coordinates = resolved.center;

  trace.push({
    node: "plan",
    detail: describePlan(plan, lang).join(" · "),
    ok: true,
  });
  trace.push({
    node: "resolve_center",
    detail: `${resolved.label} (${center.lat.toFixed(4)}, ${center.lon.toFixed(4)}) via ${resolved.source}`,
    ok: true,
  });

  const ctx: AgentContext = {
    corpus: getCorpus(),
    center,
    centerLabel: resolved.label,
    lang,
    now: new Date(),
    trace,
  };

  let places: PlaceResult[] = [];
  let events: EventResult[] = [];

  if (input.generalConversation) {
    // General chat has no local place/event retrieval.
  } else if (input.livePlaces && input.livePlaces.length > 0 && plan.intent !== "events") {
    places = [...input.livePlaces].sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0) || b.relevance - a.relevance).slice(0, 6);
    trace.push({
      node: "tool.live_places",
      detail: `${input.livePlaces.length} Google Places record(s) used instead of the local set`,
      ok: true,
    });
  } else if (!input.generalConversation && (plan.intent === "places" || plan.intent === "both")) {
    places = toolSearchPlaces(ctx, { query: retrievalQuery, filters: plan.filters, limit: 6 });
    if (places.length === 0 && query) {
      const relaxed: SearchFilters = { ...plan.filters };
      delete relaxed.openNow;
      delete relaxed.minRating;
      places = toolSearchPlaces(ctx, { query: retrievalQuery, filters: relaxed, limit: 6 });
      if (places.length > 0) {
        trace.push({ node: "relax", detail: "removed open-now and rating filters to show nearby options", ok: true });
      }
    }
  }

  const discovery = query.length === 0 && plan.intent === "places";
  if (!input.generalConversation && (plan.intent === "events" || plan.intent === "both" || discovery)) {
    events = toolUpcomingEvents(ctx, { query: retrievalQuery, filters: plan.filters, limit: 5, windowDays: 21 });
    if (events.length === 0 && query) {
      const relaxed: SearchFilters = { ...plan.filters };
      delete relaxed.freeOnly;
      delete relaxed.minRating;
      events = toolUpcomingEvents(ctx, { query: retrievalQuery, filters: relaxed, limit: 5, windowDays: 21 });
    }
  }

  if (plan.needsDetails && places.length === 1 && places[0]) {
    toolPlaceDetails(ctx, places[0].place.id);
  }

  const context = buildContextBlock(lang, places.slice(0, 6), events.slice(0, 5));
  const planLines = describePlan(plan, lang);

  let answer: string | null = null;
  if (config.groqApiKey && input.useLLM !== false) {
    answer = await generateGroundedAnswer({
      lang,
      question: query || t(lang, "events.title"),
      context,
      area: resolved.label,
      history,
    });
    trace.push({
      node: "llm.answer",
      detail: answer ? `${config.groqModel}: grounded answer` : "model unavailable, local answer used",
      ok: Boolean(answer),
    });
  }

  const usedLLM = Boolean(answer);
  let finalAnswer = answer ? stripMarkdown(answer) : composeLocalAnswer(lang, resolved.label, places, events);

  const bookingTarget = places[0]?.place.name ?? events[0]?.event.title ?? null;
  if (plan.wantsBooking && bookingTarget) {
    finalAnswer = `${finalAnswer}\n\n${t(lang, "answer.bookHint", { name: bookingTarget[lang] })}`;
    trace.push({ node: "tool.booking_ready", detail: `booking form offered for ${bookingTarget[lang]}`, ok: true });
  }

  return {
    answer: finalAnswer,
    lang,
    plan: planLines,
    trace,
    center: resolved.center,
    centerLabel: resolved.label,
    places,
    events,
    citations: [...places.map((item) => item.place.id), ...events.map((item) => item.event.id)],
    usedLLM,
  };
}
