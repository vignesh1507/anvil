import { z } from "zod";

/**
 * The section vocabulary.
 *
 * This is what makes a generated concept *a design* rather than a template
 * with the words swapped out. The model chooses which sections a page needs
 * and what order they go in, so a developer-tool concept and a consumer-health
 * concept come out structurally different, not just differently coloured.
 *
 * Every variant here has a matching renderer in
 * `src/components/preview/sections/`. Adding a variant means adding a renderer;
 * the two are checked against each other by an exhaustive switch.
 */

const nonEmpty = z.string().trim().min(1);

/**
 * An array with a *preferred* length stated in prose and generous hard bounds.
 *
 * The two are deliberately different things. Gemini can't afford array bounds
 * in a constrained-decoding schema (they're stripped before the request), so
 * every `min` that survives becomes a way for a perfectly renderable page to
 * fail validation — a bar chart with two data points is fine, and rejecting it
 * cost a 50-second retry. The preferred range guides the model through the
 * description; the hard bounds only catch output that would actually break the
 * renderer.
 */
function list<T extends z.ZodTypeAny>(
  item: T,
  preferred: string,
  hardMin: number,
  hardMax: number,
  note = "",
) {
  return z
    .array(item)
    .min(hardMin)
    .max(hardMax)
    .describe([`Aim for ${preferred} items.`, note].filter(Boolean).join(" "));
}
const icon = z.string().max(8).describe("A single emoji");

/** Optional in-prototype link. Must match one of the concept's page routes. */
const href = z
  .string()
  .describe("Route of a page in this product, e.g. /pricing. Empty for none.");

export const heroSection = z.object({
  type: z.literal("hero"),
  eyebrow: z.string().default(""),
  headline: nonEmpty.describe("Under 12 words"),
  subheadline: nonEmpty,
  primaryCta: nonEmpty,
  primaryCtaHref: href.default(""),
  secondaryCta: z.string().default(""),
  secondaryCtaHref: href.default(""),
  layout: z
    .enum(["centered", "split", "minimal"])
    .describe("split puts copy left and the visual right"),
  visual: z
    .enum(["none", "appMockup", "chatPreview", "metricBand", "codeSample"])
    .describe("What to render alongside or beneath the copy"),
  /** Only read when visual is "codeSample". */
  codeSample: z.string().default(""),
  /** Only read when visual is "metricBand". */
  metrics: list(z.object({ value: nonEmpty, label: nonEmpty }), "3", 0, 6)
    .default([]),
});

export const featureGridSection = z.object({
  type: z.literal("featureGrid"),
  heading: nonEmpty,
  subheading: z.string().default(""),
  columns: z.union([z.literal(2), z.literal(3)]),
  items: list(
    z.object({ icon, name: nonEmpty, description: nonEmpty }),
    "3-6",
    2,
    12,
  ),
});

export const featureSplitSection = z.object({
  type: z.literal("featureSplit"),
  heading: z.string().default(""),
  items: list(
    z.object({
      name: nonEmpty,
      description: nonEmpty,
      bullets: list(nonEmpty, "2-3", 1, 6),
      media: z.enum(["mockup", "chart", "checklist", "conversation"]),
    }),
    "2-3",
    1,
    6,
    "Rendered alternating left/right.",
  ),
});

export const stepsSection = z.object({
  type: z.literal("steps"),
  heading: nonEmpty,
  subheading: z.string().default(""),
  items: list(z.object({ title: nonEmpty, description: nonEmpty }), "3-4", 2, 8),
});

export const statsSection = z.object({
  type: z.literal("stats"),
  heading: z.string().default(""),
  items: list(
    z.object({
      value: nonEmpty.describe("e.g. 99.4% or 1.2M"),
      label: nonEmpty,
      detail: z.string().default(""),
    }),
    "3-4",
    2,
    6,
  ),
});

export const testimonialsSection = z.object({
  type: z.literal("testimonials"),
  heading: z.string().default(""),
  items: list(
    z.object({ quote: nonEmpty, author: nonEmpty, role: nonEmpty }),
    "2-3",
    1,
    4,
  ),
});

export const logoWallSection = z.object({
  type: z.literal("logoWall"),
  heading: nonEmpty,
  names: list(nonEmpty, "5-6", 2, 12),
});

export const faqSection = z.object({
  type: z.literal("faq"),
  heading: nonEmpty,
  items: list(z.object({ question: nonEmpty, answer: nonEmpty }), "4-6", 1, 12),
});

export const pricingSection = z.object({
  type: z.literal("pricing"),
  heading: nonEmpty,
  subheading: z.string().default(""),
  tiers: list(
    z.object({
      tier: nonEmpty,
      price: nonEmpty,
      cadence: z.string().default("/month"),
      blurb: nonEmpty,
      highlights: list(nonEmpty, "4-5", 1, 10),
      featured: z.boolean().default(false),
      cta: nonEmpty,
    }),
    "3",
    1,
    5,
  ),
});

export const ctaSection = z.object({
  type: z.literal("cta"),
  headline: nonEmpty,
  body: nonEmpty,
  primaryCta: nonEmpty,
  primaryCtaHref: href.default(""),
  secondaryCta: z.string().default(""),
});

export const comparisonSection = z.object({
  type: z.literal("comparison"),
  heading: nonEmpty,
  columns: list(nonEmpty, "3", 2, 5, "The first column is your product."),
  rows: list(
    z.object({
      label: nonEmpty,
      values: list(
        nonEmpty,
        "one per column",
        1,
        6,
        'Use "yes"/"no" for booleans.',
      ),
    }),
    "5-6",
    1,
    12,
  ),
});

/** Renders a chat that actually talks to the model, in character. */
export const chatSection = z.object({
  type: z.literal("chat"),
  heading: nonEmpty,
  description: nonEmpty,
  assistantName: nonEmpty,
  persona: nonEmpty.describe(
    "Instructions for how this product's assistant should answer: its domain, tone, and what it must refuse or caveat.",
  ),
  suggestedPrompts: list(nonEmpty, "3", 1, 6),
  placeholder: nonEmpty,
});

export const dashboardSection = z.object({
  type: z.literal("dashboard"),
  heading: nonEmpty,
  cards: list(
    z.object({
      label: nonEmpty,
      value: nonEmpty,
      delta: z.string().default(""),
      trend: z.enum(["up", "down", "flat"]),
    }),
    "3-4",
    1,
    6,
  ),
  panels: list(
    z.object({
      title: nonEmpty,
      kind: z.enum(["bar", "line", "list", "table"]),
      series: list(
        z.object({ label: nonEmpty, value: z.number() }),
        "5-6",
        0,
        12,
        "Used by bar and line.",
      ),
      rows: list(
        z.object({
          label: nonEmpty,
          detail: nonEmpty,
          status: z.string().default(""),
        }),
        "4-5",
        0,
        10,
        "Used by list and table.",
      ).default([]),
    }),
    "2",
    1,
    4,
  ),
});

export const formSection = z.object({
  type: z.literal("form"),
  heading: nonEmpty,
  description: z.string().default(""),
  fields: list(
    z.object({
      label: nonEmpty,
      name: nonEmpty,
      kind: z.enum(["text", "email", "textarea", "select", "number"]),
      placeholder: z.string().default(""),
      options: list(nonEmpty, "3-5 when kind is select", 0, 10).default([]),
      required: z.boolean().default(true),
    }),
    "4-5",
    1,
    10,
  ),
  submitLabel: nonEmpty,
  successMessage: nonEmpty,
});

export const gallerySection = z.object({
  type: z.literal("gallery"),
  heading: nonEmpty,
  items: list(
    z.object({ title: nonEmpty, caption: nonEmpty, tag: z.string().default("") }),
    "3-4",
    1,
    9,
  ),
});

export const timelineSection = z.object({
  type: z.literal("timeline"),
  heading: nonEmpty,
  items: list(
    z.object({ marker: nonEmpty, title: nonEmpty, description: nonEmpty }),
    "4-5",
    2,
    10,
  ),
});

export const tabsSection = z.object({
  type: z.literal("tabs"),
  heading: nonEmpty,
  items: list(
    z.object({
      label: nonEmpty,
      title: nonEmpty,
      body: nonEmpty,
      bullets: list(nonEmpty, "3", 1, 6),
    }),
    "3",
    2,
    6,
  ),
});

export const proseSection = z.object({
  type: z.literal("prose"),
  heading: nonEmpty,
  paragraphs: list(nonEmpty, "2-3", 1, 6),
});

/** Lookup from section type to its schema, used to build per-page schemas. */
export const SECTION_SCHEMAS = {
  hero: heroSection,
  featureGrid: featureGridSection,
  featureSplit: featureSplitSection,
  steps: stepsSection,
  stats: statsSection,
  testimonials: testimonialsSection,
  logoWall: logoWallSection,
  faq: faqSection,
  pricing: pricingSection,
  cta: ctaSection,
  comparison: comparisonSection,
  chat: chatSection,
  dashboard: dashboardSection,
  form: formSection,
  gallery: gallerySection,
  timeline: timelineSection,
  tabs: tabsSection,
  prose: proseSection,
} as const;

export const sectionSchema = z.discriminatedUnion("type", [
  heroSection,
  featureGridSection,
  featureSplitSection,
  stepsSection,
  statsSection,
  testimonialsSection,
  logoWallSection,
  faqSection,
  pricingSection,
  ctaSection,
  comparisonSection,
  chatSection,
  dashboardSection,
  formSection,
  gallerySection,
  timelineSection,
  tabsSection,
  proseSection,
]);

export type Section = z.infer<typeof sectionSchema>;
export type SectionType = Section["type"];

export const SECTION_TYPES = [
  "hero",
  "featureGrid",
  "featureSplit",
  "steps",
  "stats",
  "testimonials",
  "logoWall",
  "faq",
  "pricing",
  "cta",
  "comparison",
  "chat",
  "dashboard",
  "form",
  "gallery",
  "timeline",
  "tabs",
  "prose",
] as const satisfies readonly SectionType[];

/** Human labels, used in the blueprint panel and the section inspector. */
export const SECTION_LABELS: Record<SectionType, string> = {
  hero: "Hero",
  featureGrid: "Feature grid",
  featureSplit: "Feature detail",
  steps: "How it works",
  stats: "Stats",
  testimonials: "Testimonials",
  logoWall: "Logo wall",
  faq: "FAQ",
  pricing: "Pricing",
  cta: "Call to action",
  comparison: "Comparison table",
  chat: "Live AI chat",
  dashboard: "Dashboard",
  form: "Form",
  gallery: "Gallery",
  timeline: "Timeline",
  tabs: "Tabbed detail",
  prose: "Prose",
};
