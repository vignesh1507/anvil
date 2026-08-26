import { z } from "zod";

import {
  SECTION_SCHEMAS,
  SECTION_TYPES,
  sectionSchema,
  type Section,
  type SectionType,
} from "@/lib/ai/sections";

/**
 * The shapes below are the contract between the model and the rest of the app.
 * They serve three jobs at once:
 *   1. runtime validation of model output (`safeParse` before anything is stored)
 *   2. TypeScript types for the UI
 *   3. the JSON schema we hand to Gemini's structured-output mode
 *
 * Keeping one source of truth is what stops "the model returned a slightly
 * different key this time" from ever reaching the database.
 */

const nonEmpty = z.string().trim().min(1);

export const analysisSchema = z.object({
  productName: nonEmpty.describe("The existing product's name"),
  oneLiner: nonEmpty.describe("A single sentence describing what it does"),
  whatItDoes: nonEmpty.describe("2-4 sentences on the existing product"),
  positioning: nonEmpty.describe("How the product positions itself in market"),
  targetUsers: z.array(nonEmpty).min(1).max(8).describe("Aim for 3-4."),
  coreProblem: nonEmpty,
  keyFeatures: z
    .array(
      z.object({
        name: nonEmpty,
        description: nonEmpty,
      }),
    )
    .min(2)
    .max(12)
    .describe("Aim for 4-6."),
  businessModel: z.object({
    type: nonEmpty.describe("e.g. SaaS subscription, marketplace, ads"),
    summary: nonEmpty,
    pricingSignals: z.array(z.string()).max(10),
  }),
  strengths: z.array(nonEmpty).min(1).max(8).describe("Aim for 3-4."),
  gaps: z
    .array(nonEmpty)
    .min(1)
    .max(8)
    .describe("Weaknesses / missed opportunities. Aim for 3-4."),
  suggestedImprovements: z
    .array(
      z.object({
        title: nonEmpty,
        rationale: nonEmpty,
        impact: z.enum(["high", "medium", "low"]),
      }),
    )
    .min(1)
    .max(10)
    .describe("Aim for 4-5."),
  mvpFeatures: z
    .array(
      z.object({
        name: nonEmpty,
        description: nonEmpty,
        priority: z.enum(["must-have", "should-have", "nice-to-have"]),
      }),
    )
    .min(2)
    .max(12)
    .describe("Aim for 5-6."),
  confidence: z
    .enum(["high", "medium", "low"])
    .describe("How much real signal the page content gave"),
});

export type Analysis = z.infer<typeof analysisSchema>;

/**
 * A product concept is generated in two phases.
 *
 * Phase 1 produces the *spec*: identity, features, navigation, UI direction,
 * pricing, and the list of pages with their intent — but no page content.
 * Phase 2 designs each page's sections, one model call per page, in parallel.
 *
 * Splitting it this way buys three things:
 *   - no output-token cliff, because no single call has to emit every page
 *   - wall-clock time that doesn't grow with page count
 *   - refinement that can regenerate only the pages an instruction touches,
 *     leaving the rest byte-identical rather than trusting the model not to
 *     drift on fields nobody asked about
 */

export const uiDirectionSchema = z.object({
  vibe: nonEmpty.describe("e.g. 'clinical and calm', 'dense developer tool'"),
  primaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "must be a #rrggbb hex colour"),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  surfaceColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .describe("Card and panel background, slightly off the page background"),
  textColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  typography: nonEmpty.describe("Font pairing direction"),
  radius: z.enum(["sharp", "soft", "round"]),
  density: z.enum(["airy", "balanced", "dense"]),
  theme: z.enum(["light", "dark"]),
  principles: z.array(nonEmpty).min(1).max(8).describe("Aim for 3-4."),
});

export type UiDirection = z.infer<typeof uiDirectionSchema>;

const pageIntentSchema = z.object({
  name: nonEmpty,
  route: nonEmpty.describe('Path starting with /, e.g. "/" or "/pricing"'),
  purpose: nonEmpty.describe("What this page must accomplish for the visitor"),
  /**
   * The section types this page should use, in order. The page designer is
   * held to this plan, which is what keeps navigation, features and pages
   * describing the same product.
   */
  sectionPlan: z
    .array(z.enum(SECTION_TYPES))
    .min(1)
    .max(8)
    .describe(
      "Ordered section types, 3-5 of them. Vary these across pages and products.",
    ),
});

export const productSpecSchema = z.object({
  productName: nonEmpty,
  tagline: nonEmpty.describe("Short punchy tagline, max ~10 words"),
  description: nonEmpty.describe("2-3 sentence product description"),
  positioning: nonEmpty.describe("Who it is for and why it wins"),
  features: z
    .array(
      z.object({ name: nonEmpty, description: nonEmpty, icon: z.string().max(8) }),
    )
    .min(2)
    .max(12)
    .describe("Aim for 4-6."),
  navigation: z
    .array(z.object({ label: nonEmpty, href: nonEmpty }))
    .min(1)
    .max(8)
    .describe(
      "One per page, 3-5 total. Every href MUST be the exact route of a page in `pages`.",
    ),
  pages: z
    .array(pageIntentSchema)
    .min(1)
    .max(6)
    .describe("Aim for 3-5. Every page costs build time, so earn each one."),
  uiDirection: uiDirectionSchema,
  pricing: z
    .array(
      z.object({
        tier: nonEmpty,
        price: nonEmpty,
        cadence: z.string().default("/month"),
        blurb: nonEmpty,
        highlights: z.array(nonEmpty).min(1).max(10).describe("Aim for 4-5."),
        featured: z.boolean().default(false),
      }),
    )
    .max(5)
    .describe("Aim for 3 tiers. Empty array means the concept has no pricing."),
  techStack: z.array(nonEmpty).min(1).max(14).describe("Aim for 5-7."),
  roadmap: z
    .array(
      z.object({
        phase: nonEmpty,
        goal: nonEmpty,
        items: z.array(nonEmpty).min(1).max(8).describe("Aim for 3."),
      }),
    )
    .min(1)
    .max(5)
    .describe("Aim for 3 phases."),
});

export type ProductSpec = z.infer<typeof productSpecSchema>;

/**
 * Phase 2 output: the actual content of one page.
 *
 * The schema is built per page from its section plan, as a tuple, for two
 * reasons. Gemini rejects the full 18-variant union nested in an array —
 * "the specified schema produces a constraint that has too many states for
 * serving" — and a tuple of exactly the planned types is a fraction of the
 * size. It also makes the plan structurally binding: the model cannot skip,
 * reorder or invent a section, so the layout decided in phase 1 is the layout
 * that gets rendered.
 */
export function buildPageContentSchema(plan: SectionType[]) {
  const members = plan.map((type) => SECTION_SCHEMAS[type]);
  return z.object({
    sections: z.tuple(
      members as unknown as [z.ZodTypeAny, ...z.ZodTypeAny[]],
    ),
  });
}

/** Lenient fallback used only when the strict tuple attempt fails outright. */
export const loosePageContentSchema = z.object({
  sections: z.array(sectionSchema).min(1).max(10),
});

export type PageContent = { sections: Section[] };

/** A page once both phases have run. */
export const pageSchema = pageIntentSchema.extend({
  sections: z.array(sectionSchema),
});

export type Page = z.infer<typeof pageSchema>;

/** The complete concept: spec plus designed pages. */
export const blueprintSchema = productSpecSchema.extend({
  pages: z.array(pageSchema).min(1).max(6),
});

export type Blueprint = z.infer<typeof blueprintSchema>;

/**
 * A refinement edits the spec and names which pages need redesigning.
 *
 * The model never rewrites page content directly — it says *what* changed and
 * *which pages are now stale*, and the page designer regenerates only those.
 * Pages left off the list are carried over untouched, which makes "change
 * nothing I didn't ask about" a property of the pipeline rather than a request.
 */
export const refinementSchema = z.object({
  changeSummary: nonEmpty.describe(
    "1-2 sentences, first person, addressed to the user, describing what you changed",
  ),
  spec: productSpecSchema,
  pagesToRegenerate: z
    .array(nonEmpty)
    .describe(
      "Routes of pages whose content must be redesigned. Include newly added pages. Leave out pages the instruction does not affect.",
    ),
});

export type Refinement = z.infer<typeof refinementSchema>;
