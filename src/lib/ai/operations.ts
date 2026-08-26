import "server-only";

import { db, schema } from "@/lib/db";
import { generateStructured, type GenerateResult } from "@/lib/ai/gemini";
import {
  ANALYST_SYSTEM,
  BUILDER_SYSTEM,
  REFINER_SYSTEM,
  buildAnalystPrompt,
  buildBuilderPrompt,
  buildRefinerPrompt,
} from "@/lib/ai/prompts";
import {
  analysisSchema,
  blueprintSchema,
  refinementSchema,
  type Analysis,
  type Blueprint,
  type Refinement,
} from "@/lib/ai/schemas";
import type { SiteExtract } from "@/lib/scrape/fetch-site";

type LogContext = {
  kind: "analyze" | "build" | "refine";
  userId: string;
  projectId: string;
};

/**
 * Wraps a model call so every attempt — success or failure — lands in
 * `ai_requests`. Logging must never be able to fail the user's request, hence
 * the swallowed catch.
 */
async function withLogging<T>(
  context: LogContext,
  run: () => Promise<GenerateResult<T>>,
): Promise<GenerateResult<T>> {
  const startedAt = Date.now();
  try {
    const result = await run();
    void db
      .insert(schema.aiRequests)
      .values({
        userId: context.userId,
        projectId: context.projectId,
        kind: context.kind,
        model: result.model,
        status: "ok",
        latencyMs: result.latencyMs,
        promptTokens: result.promptTokens,
        outputTokens: result.outputTokens,
      })
      .catch((error) => console.error("[anvil] ai log failed:", error));
    return result;
  } catch (error) {
    void db
      .insert(schema.aiRequests)
      .values({
        userId: context.userId,
        projectId: context.projectId,
        kind: context.kind,
        model: "unknown",
        status: "error",
        latencyMs: Date.now() - startedAt,
        error: error instanceof Error ? error.message : String(error),
      })
      .catch((logError) => console.error("[anvil] ai log failed:", logError));
    throw error;
  }
}

export function analyzeProduct(
  context: Omit<LogContext, "kind">,
  input: { extract: SiteExtract; description: string; targetCustomer: string },
): Promise<GenerateResult<Analysis>> {
  return withLogging({ ...context, kind: "analyze" }, () =>
    generateStructured({
      system: ANALYST_SYSTEM,
      user: buildAnalystPrompt(input),
      schema: analysisSchema,
      // Teardown work is extraction, not invention — keep it tight.
      temperature: 0.25,
    }),
  );
}

export function buildProduct(
  context: Omit<LogContext, "kind">,
  input: {
    analysis: Analysis;
    description: string;
    targetCustomer: string;
    websiteUrl: string;
  },
): Promise<GenerateResult<Blueprint>> {
  return withLogging({ ...context, kind: "build" }, () =>
    generateStructured({
      system: BUILDER_SYSTEM,
      user: buildBuilderPrompt(input),
      schema: blueprintSchema,
      // Concepting benefits from a little room to be interesting.
      temperature: 0.8,
    }),
  );
}

export function refineProduct(
  context: Omit<LogContext, "kind">,
  input: {
    blueprint: Blueprint;
    history: Array<{ role: "user" | "assistant"; content: string }>;
    instruction: string;
  },
): Promise<GenerateResult<Refinement>> {
  return withLogging({ ...context, kind: "refine" }, () =>
    generateStructured({
      system: REFINER_SYSTEM,
      user: buildRefinerPrompt(input),
      schema: refinementSchema,
      // Edits must be surgical: low temperature keeps untouched fields stable.
      temperature: 0.3,
    }),
  );
}
