import { z } from "zod";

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
  targetUsers: z.array(nonEmpty).min(1).max(6),
  coreProblem: nonEmpty,
  keyFeatures: z
    .array(
      z.object({
        name: nonEmpty,
        description: nonEmpty,
      }),
    )
    .min(3)
    .max(10),
  businessModel: z.object({
    type: nonEmpty.describe("e.g. SaaS subscription, marketplace, ads"),
    summary: nonEmpty,
    pricingSignals: z.array(z.string()).max(6),
  }),
  strengths: z.array(nonEmpty).min(1).max(6),
  gaps: z.array(nonEmpty).min(1).max(6).describe("Weaknesses / missed opportunities"),
  suggestedImprovements: z
    .array(
      z.object({
        title: nonEmpty,
        rationale: nonEmpty,
        impact: z.enum(["high", "medium", "low"]),
      }),
    )
    .min(3)
    .max(8),
  mvpFeatures: z
    .array(
      z.object({
        name: nonEmpty,
        description: nonEmpty,
        priority: z.enum(["must-have", "should-have", "nice-to-have"]),
      }),
    )
    .min(4)
    .max(10),
  confidence: z
    .enum(["high", "medium", "low"])
    .describe("How much real signal the page content gave"),
});

export type Analysis = z.infer<typeof analysisSchema>;

export const blueprintSchema = z.object({
  productName: nonEmpty,
  tagline: nonEmpty.describe("Short punchy tagline, max ~10 words"),
  description: nonEmpty.describe("2-3 sentence product description"),
  positioning: nonEmpty.describe("Who it is for and why it wins"),
  features: z
    .array(
      z.object({
        name: nonEmpty,
        description: nonEmpty,
        /** Emoji or short glyph used as the feature card icon */
        icon: z.string().max(4).default("*"),
      }),
    )
    .min(3)
    .max(9),
  navigation: z
    .array(
      z.object({
        label: nonEmpty,
        href: nonEmpty,
      }),
    )
    .min(2)
    .max(8),
  pages: z
    .array(
      z.object({
        name: nonEmpty,
        route: nonEmpty,
        purpose: nonEmpty,
        sections: z.array(nonEmpty).min(1).max(8),
      }),
    )
    .min(2)
    .max(10),
  uiDirection: z.object({
    vibe: nonEmpty.describe("e.g. 'premium editorial', 'playful and bright'"),
    /** Hex colours, used to actually paint the live preview */
    primaryColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, "must be a #rrggbb hex colour"),
    accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    textColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    typography: nonEmpty.describe("Font pairing direction"),
    theme: z.enum(["light", "dark"]),
    principles: z.array(nonEmpty).min(2).max(6),
  }),
  hero: z.object({
    eyebrow: z.string().default(""),
    headline: nonEmpty,
    subheadline: nonEmpty,
    primaryCta: nonEmpty,
    secondaryCta: z.string().default(""),
  }),
  pricing: z
    .array(
      z.object({
        tier: nonEmpty,
        price: nonEmpty,
        cadence: z.string().default("/month"),
        blurb: nonEmpty,
        highlights: z.array(nonEmpty).min(1).max(6),
        featured: z.boolean().default(false),
      }),
    )
    .max(4)
    .describe("Empty array means the concept has no pricing page"),
  techStack: z.array(nonEmpty).min(3).max(10),
  roadmap: z
    .array(
      z.object({
        phase: nonEmpty,
        goal: nonEmpty,
        items: z.array(nonEmpty).min(1).max(6),
      }),
    )
    .min(2)
    .max(4),
});

export type Blueprint = z.infer<typeof blueprintSchema>;

/** What a refinement turn returns: the full new blueprint plus what changed. */
export const refinementSchema = z.object({
  changeSummary: nonEmpty.describe(
    "1-2 sentences, addressed to the user, describing what you changed",
  ),
  blueprint: blueprintSchema,
});

export type Refinement = z.infer<typeof refinementSchema>;
