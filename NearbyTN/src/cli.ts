import { asLang } from "./config";
import { formatDistance } from "./lib/geo";
import { categoryLabel, describeStatus, formatClock, formatDateLong, formatRating, t } from "./lib/i18n";
import { nowInTunis } from "./lib/time";
import { runAgent } from "./agents/orchestrator";
import type { Coordinates, Lang } from "./types";

interface Options {
  query: string;
  lang: Lang;
  city: string | null;
  location: Coordinates | null;
  showTrace: boolean;
  asJson: boolean;
}

function parseArgs(argv: string[]): Options {
  const options: Options = {
    query: "",
    lang: "en",
    city: null,
    location: null,
    showTrace: false,
    asJson: false,
  };
  const words: string[] = [];
  for (const arg of argv) {
    if (arg.startsWith("--lang=")) options.lang = asLang(arg.slice(7));
    else if (arg.startsWith("--city=")) options.city = arg.slice(7);
    else if (arg.startsWith("--near=")) {
      const [lat, lon] = arg.slice(7).split(",").map(Number);
      if (Number.isFinite(lat) && Number.isFinite(lon)) options.location = { lat: lat as number, lon: lon as number };
    } else if (arg === "--trace") options.showTrace = true;
    else if (arg === "--json") options.asJson = true;
    else words.push(arg);
  }
  options.query = words.join(" ").trim();
  return options;
}

const options = parseArgs(Bun.argv.slice(2));
if (!options.query) {
  console.log('Usage: bun run ask "running club near la marsa" --lang=fr --city=la_marsa');
  process.exit(1);
}

const result = await runAgent({
  query: options.query,
  lang: options.lang,
  city: options.city,
  location: options.location,
});

if (options.asJson) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

const lang = options.lang;
const dayKey = nowInTunis().dayKey;
console.log("");
console.log(result.answer);
console.log("");

if (result.places.length > 0) {
  console.log(`${t(lang, "results.title")}:`);
  for (const item of result.places) {
    const distance = item.distanceKm !== null ? formatDistance(item.distanceKm, lang) : "";
    console.log(
      `  • ${item.place.name[lang]} — ${categoryLabel(item.place.category, lang)}, ${distance}, ${formatRating(
        item.place.rating,
        lang,
      )}/5 · ${describeStatus(item.status, lang, dayKey)}`,
    );
  }
}

if (result.events.length > 0) {
  console.log(`${t(lang, "events.title")}:`);
  for (const item of result.events) {
    console.log(
      `  • ${item.event.title[lang]} — ${formatDateLong(item.occurrence.start, lang)} ${formatClock(
        item.occurrence.start,
        lang,
      )}, ${item.venue?.name[lang] ?? ""}`,
    );
  }
}

if (options.showTrace) {
  console.log("");
  console.log(`${t(lang, "agent.plan")}:`);
  for (const step of result.trace) console.log(`  [${step.ok ? "ok" : "–"}] ${step.node}: ${step.detail}`);
}

console.log("");
console.log(result.usedLLM ? t(lang, "agent.llm") : t(lang, "agent.local"));
console.log("");
