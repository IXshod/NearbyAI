import type { Lang } from "../types";

const num = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const config = {
  host: process.env.HOST ?? "127.0.0.1",
  port: num(process.env.PORT, 8787),
  defaultCenter: {
    lat: num(process.env.DEFAULT_LAT, 36.8065),
    lon: num(process.env.DEFAULT_LON, 10.1815),
  },
  defaultRadiusKm: num(process.env.DEFAULT_RADIUS_KM, 500),
  maxRadiusKm: 500,
  maxResults: 12,
  groqApiKey: process.env.GROQ_API_KEY ?? "",
  groqModel: process.env.GROQ_MODEL ?? "openai/gpt-oss-120b",
  groqUrl: "https://api.groq.com/openai/v1/chat/completions",
  llmTimeoutMs: 20_000,
} as const;

export const DEFAULT_LANG: Lang = "en";

export function asLang(value: unknown): Lang {
  return value === "fr" || value === "ar" || value === "en" ? value : DEFAULT_LANG;
}
