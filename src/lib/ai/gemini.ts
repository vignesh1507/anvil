import "server-only";

import { z } from "zod";

import { env } from "@/lib/env";

const API_ROOT = "https://generativelanguage.googleapis.com/v1beta/models";

/** Thrown when the model round-trip fails in a way the caller should surface. */
export class AiError extends Error {
  constructor(
    message: string,
    readonly detail?: unknown,
  ) {
    super(message);
    this.name = "AiError";
  }
}

type GenerateOptions<T extends z.ZodType> = {
  system: string;
  user: string;
  schema: T;
  /** Lower for extraction-style work, higher for creative concepting. */
  temperature?: number;
  maxOutputTokens?: number;
  signal?: AbortSignal;
};

export type GenerateResult<T> = {
  data: T;
  model: string;
  latencyMs: number;
  promptTokens: number | null;
  outputTokens: number | null;
};

type GeminiResponse = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
  };
  error?: { message?: string; status?: string };
  promptFeedback?: { blockReason?: string };
};

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callModel(
  model: string,
  body: unknown,
  signal?: AbortSignal,
): Promise<GeminiResponse> {
  const response = await fetch(
    `${API_ROOT}/${encodeURIComponent(model)}:generateContent?key=${env.GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    },
  );

  const json = (await response.json().catch(() => null)) as GeminiResponse | null;

  if (!response.ok) {
    const message =
      json?.error?.message ?? `Gemini request failed with ${response.status}`;
    const error = new AiError(message, { status: response.status });
    // Attach the HTTP status so the retry loop can decide.
    (error as AiError & { status?: number }).status = response.status;
    throw error;
  }

  if (!json) throw new AiError("Gemini returned an unparseable response.");
  return json;
}

function extractText(response: GeminiResponse): string {
  if (response.promptFeedback?.blockReason) {
    throw new AiError(
      `The model declined to answer (${response.promptFeedback.blockReason}). Try a different website or description.`,
    );
  }

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!text) {
    const reason = response.candidates?.[0]?.finishReason ?? "unknown";
    throw new AiError(
      reason === "MAX_TOKENS"
        ? "The model ran out of output space before finishing. Try a shorter instruction."
        : `The model returned no content (finishReason: ${reason}).`,
    );
  }
  return text;
}

/**
 * Some models still wrap JSON in a ```json fence despite structured output
 * being requested, so strip it before parsing rather than failing the request.
 */
function parseJson(text: string): unknown {
  const cleaned = text
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new AiError("The model returned malformed JSON.", {
      preview: cleaned.slice(0, 400),
    });
  }
}

/**
 * Generate a value that is guaranteed to satisfy `schema`.
 *
 * Strategy, in order:
 *   1. primary model with Gemini structured output (responseJsonSchema)
 *   2. retry on transient HTTP failures with backoff
 *   3. fall back to the secondary model
 * The result is validated with Zod before it is ever handed back, so a
 * partially-hallucinated shape fails here rather than three layers deeper.
 */
export async function generateStructured<T extends z.ZodType>({
  system,
  user,
  schema,
  temperature = 0.4,
  maxOutputTokens = 16384,
  signal,
}: GenerateOptions<T>): Promise<GenerateResult<z.infer<T>>> {
  const jsonSchema = z.toJSONSchema(schema, { io: "output" });
  // Gemini rejects the $schema meta key.
  delete (jsonSchema as Record<string, unknown>).$schema;

  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig: {
      temperature,
      maxOutputTokens,
      responseMimeType: "application/json",
      responseJsonSchema: jsonSchema,
    },
  };

  const models = [env.GEMINI_MODEL, env.GEMINI_FALLBACK_MODEL].filter(
    (model, index, all) => all.indexOf(model) === index,
  );

  const startedAt = Date.now();
  let lastError: unknown;

  for (const model of models) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const response = await callModel(model, body, signal);
        const parsed = schema.safeParse(parseJson(extractText(response)));

        if (!parsed.success) {
          lastError = new AiError("The model output failed validation.", {
            issues: parsed.error.issues.slice(0, 5),
          });
          // A shape violation is worth one more roll of the dice, not more.
          if (attempt === 0) continue;
          break;
        }

        return {
          data: parsed.data,
          model,
          latencyMs: Date.now() - startedAt,
          promptTokens: response.usageMetadata?.promptTokenCount ?? null,
          outputTokens: response.usageMetadata?.candidatesTokenCount ?? null,
        };
      } catch (error) {
        lastError = error;
        const status = (error as { status?: number }).status;
        if (status && !RETRYABLE_STATUS.has(status)) break;
        if (signal?.aborted) throw error;
        await sleep(400 * 2 ** attempt);
      }
    }
  }

  if (lastError instanceof AiError) throw lastError;
  throw new AiError(
    lastError instanceof Error
      ? lastError.message
      : "The AI provider is unavailable right now.",
    lastError,
  );
}
