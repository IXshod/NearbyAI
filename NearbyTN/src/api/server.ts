import { join } from "node:path";

import { asLang, config } from "../config";
import { isValidCoordinates } from "../lib/geo";
import { runAgent } from "../agents/orchestrator";
import { prepareChat } from "../agents/chat";
import { LLMError, streamGroundedAnswer } from "../agents/llm";
import { planQuery, type Plan } from "../agents/planner";
import { searchLivePlaces, toPlaceResults } from "../live/google";
import type { Coordinates, Lang, PlaceResult, SearchFilters } from "../types";
import { bookableTarget, health, meta, placeDetails, resolveCenter, searchAll, upcomingEvents } from "./service";
import { createBooking, findBooking, validateBookingInput } from "../bookings";

const PUBLIC_DIR = join(import.meta.dir, "..", "..", "public");

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

async function serveStatic(pathname: string): Promise<Response> {
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  if (relative.includes("..")) return new Response("Not found", { status: 404 });
  const file = Bun.file(join(PUBLIC_DIR, relative));
  if (!(await file.exists())) return new Response("Not found", { status: 404 });
  const extension = relative.slice(relative.lastIndexOf("."));
  return new Response(file, {
    headers: {
      "Content-Type": CONTENT_TYPES[extension] ?? "application/octet-stream",
      "Cache-Control": "no-cache",
    },
  });
}

interface Body {
  query?: string;
  lang?: string;
  location?: Coordinates | null;
  city?: string | null;
  filters?: SearchFilters;
  limit?: number;
  includeEvents?: boolean;
  useLLM?: boolean;
  live?: boolean;
  googleKey?: string;
  radiusKm?: number;
  history?: { role?: string; content?: string }[];
}

/** Keep the last turns of a chat, with short text only. */
function sanitizeHistory(input: unknown): { role: "user" | "assistant"; content: string }[] {
  if (!Array.isArray(input)) return [];
  return input
    .slice(-8)
    .map((turn) => {
      const item = turn as { role?: string; content?: string };
      const role = item.role === "assistant" ? "assistant" : "user";
      const content = typeof item.content === "string" ? item.content.trim().slice(0, 500) : "";
      return { role, content } as { role: "user" | "assistant"; content: string };
    })
    .filter((turn) => turn.content.length > 0);
}

function googleKey(body: Body): string {
  const fromBody = typeof body.googleKey === "string" ? body.googleKey.trim() : "";
  return fromBody || (process.env.GOOGLE_PLACES_API_KEY ?? "").trim();
}

interface LiveFetch {
  places: PlaceResult[];
  error?: string;
}

/** Live places for one request. The key can come from the tab or from the environment. */
async function fetchLive(
  body: Body,
  lang: Lang,
  query: string,
  radiusKm: number | undefined,
): Promise<LiveFetch> {
  if (!body.live) return { places: [] };
  const key = googleKey(body);
  if (!key) return { places: [], error: "nokey" };

  const resolved = resolveCenter({
    location: sanitizeLocation(body.location),
    city: typeof body.city === "string" ? body.city : null,
    lang,
  });
  const result = await searchLivePlaces({
    query,
    lat: resolved.center.lat,
    lon: resolved.center.lon,
    radiusKm: radiusKm ?? config.defaultRadiusKm,
    lang,
    apiKey: key,
  });
  return { places: toPlaceResults(result.places, resolved.center), error: result.error };
}

async function readBody(request: Request): Promise<Body | null> {
  try {
    const parsed = (await request.json()) as Body;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function sanitizeFilters(input: unknown): SearchFilters {
  const filters: SearchFilters = {};
  if (!input || typeof input !== "object") return filters;
  const raw = input as Record<string, unknown>;
  if (Array.isArray(raw.categories)) filters.categories = raw.categories.filter((item): item is string => typeof item === "string");
  if (Array.isArray(raw.tags)) {
    filters.tags = raw.tags.filter((item): item is string => typeof item === "string").slice(0, 8);
  }
  if (Array.isArray(raw.eventCategories)) {
    filters.eventCategories = raw.eventCategories.filter((item): item is string => typeof item === "string");
  }
  if (typeof raw.maxDistanceKm === "number" && raw.maxDistanceKm > 0) {
    filters.maxDistanceKm = Math.min(raw.maxDistanceKm, config.maxRadiusKm);
  }
  if (typeof raw.minRating === "number" && raw.minRating >= 0 && raw.minRating <= 5) filters.minRating = raw.minRating;
  if (typeof raw.maxPriceLevel === "number") filters.maxPriceLevel = Math.max(0, Math.min(3, raw.maxPriceLevel));
  if (raw.freeOnly === true) filters.freeOnly = true;
  if (raw.openNow === true) filters.openNow = true;
  if (typeof raw.windowDays === "number" && raw.windowDays > 0) {
    filters.windowDays = Math.min(raw.windowDays, 90);
  }
  return filters;
}

function sanitizeLocation(input: unknown): Coordinates | null {
  return isValidCoordinates(input) ? { lat: input.lat, lon: input.lon } : null;
}

/** The question can name a category or a radius. The interface does not send it, so we merge it here. */
function mergePlanFilters(plan: Plan, filters: SearchFilters): SearchFilters {
  const merged: SearchFilters = { ...filters };
  if (!merged.categories?.length && plan.categories.length > 0) merged.categories = plan.categories;
  if (!merged.tags?.length && plan.filters.tags?.length) merged.tags = plan.filters.tags;
  if (merged.openNow === undefined && plan.filters.openNow) merged.openNow = true;
  if (merged.freeOnly === undefined && plan.filters.freeOnly) merged.freeOnly = true;
  if (merged.maxPriceLevel === undefined && plan.filters.maxPriceLevel !== undefined) {
    merged.maxPriceLevel = plan.filters.maxPriceLevel;
  }
  if (plan.filters.maxDistanceKm !== undefined) {
    merged.maxDistanceKm =
      merged.maxDistanceKm === undefined
        ? plan.filters.maxDistanceKm
        : Math.min(merged.maxDistanceKm, plan.filters.maxDistanceKm);
  }
  return merged;
}

async function handleApi(request: Request, url: URL): Promise<Response> {
  const { pathname } = url;
  const lang: Lang = asLang(url.searchParams.get("lang"));

  if (pathname === "/api/health") return json(health());
  if (pathname === "/api/meta") return json(meta(lang));

  if (pathname === "/api/search" && request.method === "POST") {
    const body = await readBody(request);
    if (!body) return json({ error: "invalid body" }, 400);
    const bodyLang = asLang(body.lang ?? lang);
    const query = body.query ?? "";
    const plan = planQuery(query, bodyLang);
    const filters = query.trim()
      ? mergePlanFilters(plan, sanitizeFilters(body.filters))
      : sanitizeFilters(body.filters);
    const live = await fetchLive(body, bodyLang, query, filters.maxDistanceKm);
    const response = searchAll({
      query,
      lang: bodyLang,
      location: sanitizeLocation(body.location),
      city: typeof body.city === "string" ? body.city : null,
      filters,
      limit: typeof body.limit === "number" ? Math.min(Math.max(body.limit, 1), 20) : 8,
      includeEvents: body.includeEvents !== false,
    });
    return json({
      ...response,
      intent: plan.intent,
      places: live.places.length > 0 ? live.places : response.places,
      live: live.places.length > 0,
      liveError: live.error,
    });
  }

  if (pathname === "/api/events" && request.method === "GET") {
    const response = upcomingEvents({
      query: url.searchParams.get("q") ?? "",
      lang,
      location: sanitizeLocation({
        lat: Number(url.searchParams.get("lat")),
        lon: Number(url.searchParams.get("lon")),
      }),
      city: url.searchParams.get("city"),
      filters: mergePlanFilters(
        planQuery(url.searchParams.get("q") ?? "", lang),
        sanitizeFilters({
          maxDistanceKm: url.searchParams.get("radius") ? Number(url.searchParams.get("radius")) : undefined,
          windowDays: url.searchParams.get("days") ? Number(url.searchParams.get("days")) : undefined,
        }),
      ),
      limit: 12,
    });
    return json(response);
  }

  if (pathname.startsWith("/api/places/") && request.method === "GET") {
    const placeId = decodeURIComponent(pathname.replace("/api/places/", ""));
    const details = placeDetails({
      placeId,
      lang,
      location: sanitizeLocation({
        lat: Number(url.searchParams.get("lat")),
        lon: Number(url.searchParams.get("lon")),
      }),
      city: url.searchParams.get("city"),
    });
    if (!details) return json({ error: "place not found" }, 404);
    return json(details);
  }

  if (pathname === "/api/agent" && request.method === "POST") {
    const body = await readBody(request);
    if (!body) return json({ error: "invalid body" }, 400);
    const bodyLang = asLang(body.lang ?? lang);
    const live = await fetchLive(body, bodyLang, body.query ?? "", undefined);
    const answer = await runAgent({
      query: body.query ?? "",
      lang: bodyLang,
      location: sanitizeLocation(body.location),
      city: typeof body.city === "string" ? body.city : null,
      filters: sanitizeFilters(body.filters),
      useLLM: body.useLLM !== false,
      livePlaces: live.places,
      history: sanitizeHistory(body.history),
    });
    return json({ ...answer, live: live.places.length > 0, liveError: live.error });
  }

  if (pathname === "/api/chat" && request.method === "POST") {
    const body = await readBody(request);
    if (!body) return json({ error: "invalid body" }, 400);
    const bodyLang = asLang(body.lang ?? lang);
    const query = (body.query ?? "").trim();
    if (!query) return json({ error: "empty query" }, 400);
    const history = sanitizeHistory(body.history);
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: string, data: unknown) => {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        };

        try {
          const prepared = await prepareChat({
            query,
            lang: bodyLang,
            location: sanitizeLocation(body.location),
            city: typeof body.city === "string" ? body.city : null,
            filters: sanitizeFilters(body.filters),
            history,
            googleKey: typeof body.googleKey === "string" ? body.googleKey : null,
          });

          send("results", {
            places: prepared.places,
            events: prepared.events,
            center: prepared.answer.center,
            centerLabel: prepared.answer.centerLabel,
            plan: prepared.answer.plan,
            mode: prepared.mode,
            liveError: prepared.liveError,
          });

          let full = "";
          for await (const token of streamGroundedAnswer({
            lang: bodyLang,
            question: query,
            context: prepared.context,
            area: prepared.answer.centerLabel,
            history,
          })) {
            full += token;
            send("token", { text: token });
          }

          if (!full.trim()) throw new LLMError("empty", "the model sent no text");
          send("done", { answer: full });
        } catch (error) {
          const code = error instanceof LLMError ? error.code : "server";
          console.warn(`[chat] ${code}: ${(error as Error).message}`);
          send("error", { code, message: (error as Error).message.slice(0, 300) });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  }

  if (pathname === "/api/bookings" && request.method === "POST") {
    const body = await readBody(request);
    const checked = validateBookingInput(body as Parameters<typeof validateBookingInput>[0]);
    if (!checked.ok) return json({ error: checked.error }, 400);
    const fallback =
      typeof body?.targetName === "string" ? body.targetName.trim().slice(0, 80) : "";
    const targetName = bookableTarget(checked.value.kind, checked.value.targetId) ??
      (fallback ? { en: fallback, fr: fallback, ar: fallback } : null);
    if (!targetName) return json({ error: "target" }, 404);
    const booking = await createBooking(checked.value, targetName);
    return json({ booking }, 201);
  }

  if (pathname.startsWith("/api/bookings/") && request.method === "GET") {
    const code = decodeURIComponent(pathname.slice("/api/bookings/".length));
    const booking = await findBooking(code);
    if (!booking) return json({ error: "notfound" }, 404);
    return json({ booking });
  }

  if (pathname === "/api/live" && request.method === "POST") {
    const body = await readBody(request);
    if (!body) return json({ error: "invalid body" }, 400);
    const bodyLang = asLang(body.lang ?? lang);
    const live = await fetchLive(
      { ...body, live: true },
      bodyLang,
      body.query ?? "",
      typeof body.radiusKm === "number" ? body.radiusKm : undefined,
    );
    return json({ places: live.places, error: live.error, lang: bodyLang });
  }

  return json({ error: "unknown endpoint" }, 404);
}

const server = Bun.serve({
  hostname: config.host,
  port: config.port,
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, url);
      } catch (error) {
        console.error("[api] error", error);
        return json({ error: "server error" }, 500);
      }
    }
    return serveStatic(url.pathname);
  },
});

if (import.meta.main) {
  console.log(`NearbyTN is running on http://${config.host}:${server.port}`);
  console.log(`Language model: ${config.groqApiKey ? config.groqModel : "local templates (set GROQ_API_KEY to use Groq)"}`);
}

export { server };
