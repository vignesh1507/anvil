import "server-only";

import { db, schema } from "@/lib/db";
import { generateStructured, type GenerateResult } from "@/lib/ai/gemini";
import {
  ANALYST_SYSTEM,
  BUILDER_SYSTEM,
  PAGE_DESIGNER_SYSTEM,
  REFINER_SYSTEM,
  buildAnalystPrompt,
  buildBuilderPrompt,
  buildPageDesignerPrompt,
  buildRefinerPrompt,
} from "@/lib/ai/prompts";
import {
  analysisSchema,
  buildPageContentSchema,
  loosePageContentSchema,
  productSpecSchema,
  refinementSchema,
  type Analysis,
  type Blueprint,
  type Page,
  type ProductSpec,
  type Refinement,
} from "@/lib/ai/schemas";
import { sectionSchema, type Section } from "@/lib/ai/sections";
import { enforceRequestedCapabilities } from "@/lib/blueprint/intent";
import {
  normalizeRoute,
  normalizeSpecRoutes,
  reconcileBlueprint,
} from "@/lib/blueprint/reconcile";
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

/**
 * Salvages a page whose strict shape failed.
 *
 * Used only by the lenient fallback: keeps whatever sections are individually
 * valid and discards the rest, so one malformed section costs one section
 * rather than the whole page.
 */
function salvageSections(raw: unknown): unknown {
  if (
    typeof raw !== "object" ||
    raw === null ||
    !Array.isArray((raw as { sections?: unknown }).sections)
  ) {
    return raw;
  }

  const candidates = (raw as { sections: unknown[] }).sections;
  const kept = candidates.filter((section) => sectionSchema.safeParse(section).success);

  if (kept.length !== candidates.length) {
    console.warn(
      `[anvil] salvaged page, dropped ${candidates.length - kept.length} section(s)`,
    );
  }

  return { ...(raw as object), sections: kept };
}

type PagePlan = ProductSpec["pages"][number];

/**
 * Designs one page's content.
 *
 * The schema is a tuple built from this page's section plan, which keeps the
 * request small enough for Gemini to serve and makes the plan binding. If that
 * strict attempt fails, one lenient retry accepts any valid sections rather
 * than losing the page entirely.
 *
 * `existingSections` + `instruction` puts it in revision mode, where it is
 * asked to preserve untouched copy rather than start over.
 */
async function designPage(
  context: Omit<LogContext, "kind">,
  kind: LogContext["kind"],
  input: {
    spec: ProductSpec;
    page: PagePlan;
    existingSections?: Section[];
    instruction?: string;
  },
): Promise<GenerateResult<{ sections: Section[] }>> {
  const request = {
    system: PAGE_DESIGNER_SYSTEM,
    user: buildPageDesignerPrompt(input),
    // Page copy is where the concept has to feel alive.
    temperature: 0.85,
  };

  try {
    const strict = await withLogging({ ...context, kind }, () =>
      generateStructured({
        ...request,
        schema: buildPageContentSchema(input.page.sectionPlan),
      }),
    );
    return strict as GenerateResult<{ sections: Section[] }>;
  } catch (error) {
    console.warn(
      `[anvil] strict page design failed for ${input.page.route}, retrying leniently:`,
      error instanceof Error ? error.message : error,
      JSON.stringify((error as { detail?: unknown })?.detail ?? {}).slice(0, 600),
    );
    const lenient = await withLogging({ ...context, kind }, () =>
      generateStructured({
        ...request,
        schema: loosePageContentSchema,
        repair: salvageSections,
      }),
    );
    return lenient as GenerateResult<{ sections: Section[] }>;
  }
}

/**
 * Designs every page in parallel.
 *
 * One call per page rather than one call for the whole concept: the output
 * token budget then scales with the largest page instead of the total, and
 * wall-clock time stops growing with page count. A page that fails outright
 * still yields a usable concept — it comes back with no sections and the UI
 * says so, rather than the entire build erroring.
 */
async function designPages(
  context: Omit<LogContext, "kind">,
  kind: LogContext["kind"],
  spec: ProductSpec,
  plans: PagePlan[],
  revisions?: Map<string, { sections: Section[]; instruction: string }>,
): Promise<{ pages: Page[]; model: string; failed: string[] }> {
  const results = await Promise.allSettled(
    plans.map((page) => {
      const revision = revisions?.get(page.route);
      return designPage(context, kind, {
        spec,
        page,
        existingSections: revision?.sections,
        instruction: revision?.instruction,
      });
    }),
  );

  const failed: string[] = [];
  let model = "unknown";

  const pages = plans.map((plan, index) => {
    const result = results[index];
    if (result.status === "fulfilled") {
      model = result.value.model;
      return { ...plan, sections: result.value.data.sections };
    }
    console.error(`[anvil] page design failed for ${plan.route}:`, result.reason);
    failed.push(plan.route);
    return { ...plan, sections: [] };
  });

  return { pages, model, failed };
}

export type BuildResult = {
  blueprint: Blueprint;
  model: string;
  repairs: string[];
  failedPages: string[];
};

export async function buildProduct(
  context: Omit<LogContext, "kind">,
  input: {
    analysis: Analysis;
    description: string;
    targetCustomer: string;
    websiteUrl: string;
  },
): Promise<BuildResult> {
  const generated = await withLogging({ ...context, kind: "build" }, () =>
    generateStructured({
      system: BUILDER_SYSTEM,
      user: buildBuilderPrompt(input),
      schema: productSpecSchema,
      // Concepting benefits from room to be interesting.
      temperature: 0.85,
    }),
  );

  // Clean the routes before any page is designed, so page content and links
  // are written against the routes that will actually exist.
  const spec = normalizeSpecRoutes(generated.data);
  const designed = await designPages(context, "build", spec, spec.pages);

  const { blueprint, repairs } = reconcileBlueprint({
    ...spec,
    pages: designed.pages,
  });

  return {
    blueprint,
    model: generated.model,
    repairs,
    failedPages: designed.failed,
  };
}

export type RefineResult = {
  blueprint: Blueprint;
  changeSummary: string;
  model: string;
  repairs: string[];
  failedPages: string[];
  regenerated: string[];
};

export async function refineProduct(
  context: Omit<LogContext, "kind">,
  input: {
    blueprint: Blueprint;
    history: Array<{ role: "user" | "assistant"; content: string }>;
    instruction: string;
  },
): Promise<RefineResult> {
  const { pages: currentPages, ...currentSpec } = input.blueprint;

  const refinement: GenerateResult<Refinement> = await withLogging(
    { ...context, kind: "refine" },
    () =>
      generateStructured({
        system: REFINER_SYSTEM,
        user: buildRefinerPrompt({
          spec: {
            ...currentSpec,
            pages: currentPages.map(({ name, route, purpose, sectionPlan }) => ({
              name,
              route,
              purpose,
              sectionPlan,
            })),
          },
          pages: currentPages.map((page) => ({
            route: page.route,
            name: page.name,
            sectionTypes: page.sections.map((section) => section.type),
          })),
          history: input.history,
          instruction: input.instruction,
        }),
        schema: refinementSchema,
        // Edits must be surgical.
        temperature: 0.35,
      }),
  );

  const normalized = normalizeSpecRoutes(refinement.data.spec);
  const existingByRoute = new Map(
    currentPages.map((page) => [page.route, page] as const),
  );

  // If the instruction named a capability the model didn't deliver, put it in.
  const enforced = enforceRequestedCapabilities(
    input.instruction,
    normalized,
    new Set(existingByRoute.keys()),
  );
  const spec = enforced.spec;
  if (enforced.notes.length > 0) {
    console.info("[anvil] enforced requested capabilities:", enforced.notes);
  }

  // Normalised on both sides, so "https://x.com/chat" and "/chat" are the
  // same page and only genuinely affected pages get rebuilt.
  const stale = new Set([
    ...refinement.data.pagesToRegenerate.map(normalizeRoute),
    ...enforced.stale,
  ]);
  const toRegenerate: PagePlan[] = [];
  const carriedOver: Page[] = [];

  for (const plan of spec.pages) {
    const existing = existingByRoute.get(plan.route);

    // A page is redesigned when the model says so, when it is brand new, or
    // when its section plan changed — a plan the content no longer matches is
    // exactly the "you added a nav item but no page" failure.
    const planChanged =
      existing !== undefined &&
      existing.sectionPlan.join("|") !== plan.sectionPlan.join("|");

    if (stale.has(plan.route) || !existing || planChanged || existing.sections.length === 0) {
      toRegenerate.push(plan);
    } else {
      carriedOver.push({ ...plan, sections: existing.sections });
    }
  }

  const revisions = new Map(
    toRegenerate
      .filter((plan) => existingByRoute.has(plan.route))
      .map((plan) => [
        plan.route,
        {
          sections: existingByRoute.get(plan.route)!.sections,
          instruction: input.instruction,
        },
      ]),
  );

  const designed = toRegenerate.length
    ? await designPages(context, "refine", spec, toRegenerate, revisions)
    : { pages: [] as Page[], model: refinement.model, failed: [] as string[] };

  const bySpecOrder = new Map(
    [...carriedOver, ...designed.pages].map((page) => [page.route, page] as const),
  );

  const { blueprint, repairs } = reconcileBlueprint({
    ...spec,
    pages: spec.pages
      .map((plan) => bySpecOrder.get(plan.route))
      .filter((page): page is Page => page !== undefined),
  });

  return {
    blueprint,
    changeSummary: refinement.data.changeSummary,
    model: refinement.model,
    repairs: [...repairs, ...enforced.notes],
    failedPages: designed.failed,
    regenerated: toRegenerate.map((plan) => plan.route),
  };
}
