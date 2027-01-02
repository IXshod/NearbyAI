import { config } from "../config";
import type { Lang } from "../types";
import { buildSystemPrompt, buildUserPrompt, type ChatTurn } from "./prompts";

export interface LLMRequest {
  lang: Lang;
  question: string;
  context: string;
  area: string;
  history?: ChatTurn[];
}

/** Ask Groq for a grounded answer. Returns null when there is no key or the call fails. */
export class LLMError extends Error {
  constructor(
    public code: "nokey" | "http" | "network" | "empty",
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = "LLMError";
  }
}

const requestMessages = (request: LLMRequest) => [
  { role: "system" as const, content: buildSystemPrompt(request.lang) },
  {
    role: "user" as const,
    content: buildUserPrompt(
      request.lang,
      request.question,
      request.context,
      request.area,
      request.history ?? [],
    ),
  },
];

export async function generateGroundedAnswer(request: LLMRequest): Promise<string | null> {
  if (!config.groqApiKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.llmTimeoutMs);
  try {
    const response = await fetch(config.groqUrl, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.groqApiKey}`,
      },
      body: JSON.stringify({
        model: config.groqModel,
        temperature: 0.2,
        max_tokens: 900,
        reasoning_effort: "low",
        messages: requestMessages(request),
      }),
    });

    if (!response.ok) {
      console.warn(`[llm] Groq returned ${response.status}`);
      return null;
    }

    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = payload.choices?.[0]?.message?.content?.trim();
    if (!text) {
      console.warn("[llm] empty answer, local templates used");
      return null;
    }
    return text;
  } catch (error) {
    console.warn(`[llm] call failed: ${(error as Error).message}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Stream a grounded answer from Groq. Yields text tokens as they arrive.
 * Throws LLMError with a code the interface can translate.
 */
export async function* streamGroundedAnswer(request: LLMRequest): AsyncGenerator<string> {
  if (!config.groqApiKey) throw new LLMError("nokey", "GROQ_API_KEY is not set");

  let response: Response;
  try {
    response = await fetch(config.groqUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.groqApiKey}`,
      },
      body: JSON.stringify({
        model: config.groqModel,
        temperature: 0.2,
        max_tokens: 900,
        reasoning_effort: "low",
        stream: true,
        messages: requestMessages(request),
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch (error) {
    throw new LLMError("network", (error as Error).message);
  }

  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => "");
    throw new LLMError("http", `Groq returned ${response.status}: ${detail.slice(0, 200)}`, response.status);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const payload = JSON.parse(data) as {
          choices?: { delta?: { content?: string } }[];
        };
        const token = payload.choices?.[0]?.delta?.content;
        if (token) yield token;
      } catch {
        // A partial line; the next read completes it.
      }
    }
  }
}
