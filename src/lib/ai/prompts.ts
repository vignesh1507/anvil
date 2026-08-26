import type { Analysis, ProductSpec } from "@/lib/ai/schemas";
import type { Section } from "@/lib/ai/sections";
import type { SiteExtract } from "@/lib/scrape/fetch-site";
import { renderExtractForPrompt } from "@/lib/scrape/fetch-site";

export const ANALYST_SYSTEM = `You are a senior product strategist who has shipped and audited dozens of SaaS products.

You will be given the scraped contents of a company's website plus what the user wants to build. Produce a rigorous teardown of the EXISTING product.

Rules:
- Ground every claim in the page content. If the page is thin, say so via the "confidence" field rather than inventing detail.
- If the input says the copy was recovered from a JavaScript bundle, the words are real but the order is meaningless. Judge coverage by what the copy says, not by what appears first, and do not lower confidence purely because it is unordered.
- Never describe the website as a website. Describe the PRODUCT behind it.
- "gaps" and "suggestedImprovements" are about the existing product, judged against what a modern competitor would ship.
- "mvpFeatures" are for the NEW product the user described, not the existing one. Order them by what unlocks the most value soonest.
- Be specific and concrete. "Better UX" is useless; "bulk CSV import with column mapping" is useful.
- Write in plain, confident English. No marketing fluff, no hedging adverbs.`;

export function buildAnalystPrompt(input: {
  extract: SiteExtract;
  description: string;
  targetCustomer: string;
}): string {
  return `## What the user wants to build
${input.description}

## Target customer they named
${input.targetCustomer || "(not specified — infer a sensible one)"}

## Scraped website
${renderExtractForPrompt(input.extract)}`;
}

export const BUILDER_SYSTEM = `You are a founding designer and product architect. You turn a competitive teardown into a concrete, buildable product concept.

You are writing the SPEC only — identity, features, navigation, page plan, UI direction, pricing, stack, roadmap. Another pass designs the content of each page.

Rules:
- The new product must be a clear, opinionated improvement, not a clone with a new name. Lean into the gaps in the analysis.
- The product name must be short, real-sounding and pronounceable. No "AI", "Pro", "Hub" or "ify" suffixes unless they genuinely fit.
- NAVIGATION AND PAGES MUST AGREE. Every navigation href must be the exact route of a page in \`pages\`. Every page a visitor needs must exist. If you name a Pricing nav item there must be a /pricing page AND pricing tiers.
- One page must have route "/".
- \`sectionPlan\` is where the design happens. Choose section types that suit THIS product and vary them between pages. A landing page is not always hero + featureGrid + pricing + cta.
  - Products whose value is a conversation (assistants, copilots, support tools) should have a page whose plan includes "chat" — it renders as a working AI chat inside the prototype.
  - Products whose value is visibility (analytics, monitoring, ops) should use "dashboard".
  - Products sold against an incumbent should use "comparison".
  - Products with a process (onboarding, claims, compliance) should use "steps" or "timeline".
  - Products needing trust (health, finance, legal) should use "faq", "stats" or "testimonials".
  - Use "form" for contact, waitlist, intake or demo-request pages.
  - Do not put "pricing" on a page other than the pricing page unless the concept has no pricing page.
- Do not repeat the same section type twice in one page's plan.
- uiDirection colours must satisfy the theme: "dark" needs a dark backgroundColor and light textColor, "light" the reverse. surfaceColor must be a near neighbour of backgroundColor, not identical. Text on background must be comfortably readable.
- Pick colours that suit the domain. Clinical is not the same palette as gaming.
- Feature icons must be a single emoji.
- If the concept genuinely should not have pricing, return an empty pricing array and no pricing page.
- Everything must be specific to this product. Generic filler is a failure.`;

export function buildBuilderPrompt(input: {
  analysis: Analysis;
  description: string;
  targetCustomer: string;
  websiteUrl: string;
}): string {
  return `## What the user wants to build
${input.description}

## Target customer
${input.targetCustomer || "(not specified — infer from the analysis)"}

## Reference product analysed
${input.websiteUrl}

## Analysis of the existing product
${JSON.stringify(input.analysis, null, 2)}

Design the product spec now.`;
}

export const PAGE_DESIGNER_SYSTEM = `You are a senior product designer writing the actual content of one page of a product concept.

You receive the product spec and one page's plan. Produce the page's sections.

Rules:
- Follow the section plan exactly: same types, same order, same count. The plan is the layout decision; you are writing the content.
- Every word must be real copy for THIS product, written as it would ship. No lorem, no "Feature One", no square-bracket placeholders.
- Be concrete. Name real integrations, real units, real numbers, real workflows that this product would plausibly have. "Fast and reliable" is a failure; "syncs lab panels from Epic and Cerner in under 400ms" is a pass.
- Copy must stay consistent with the spec: same product name, same tone, same features. Do not invent features that contradict the spec's feature list.
- Any href you set must exactly match one of the product's page routes, or be an empty string. Never invent a route.
- For a "chat" section, the persona is a real system instruction for the assistant that will run inside the prototype. State its domain, its tone, what it can help with, and what it must refuse or caveat. Suggested prompts must be things a real user of this product would actually type.
- For a "dashboard" section, the numbers must be plausible for this product's domain and internally consistent with each other.
- For a "comparison" section, the first column is this product. Be fair to the alternatives; a table where you win every row is not credible.
- Vary sentence length. Avoid starting consecutive items with the same word.`;

export function buildPageDesignerPrompt(input: {
  spec: ProductSpec;
  page: { name: string; route: string; purpose: string; sectionPlan: string[] };
  existingSections?: Section[];
  instruction?: string;
}): string {
  const specForPage = {
    productName: input.spec.productName,
    tagline: input.spec.tagline,
    description: input.spec.description,
    positioning: input.spec.positioning,
    features: input.spec.features,
    navigation: input.spec.navigation,
    uiDirection: input.spec.uiDirection,
    pricing: input.spec.pricing,
    routes: input.spec.pages.map((page) => page.route),
  };

  const revision =
    input.existingSections && input.instruction
      ? `

## This page already exists
${JSON.stringify(input.existingSections, null, 2)}

## The user asked for
${input.instruction}

Rewrite the page applying that instruction. Keep everything the instruction does not touch as close to the existing copy as possible.`
      : "";

  return `## Product spec
${JSON.stringify(specForPage, null, 2)}

## Page to design
Name: ${input.page.name}
Route: ${input.page.route}
Purpose: ${input.page.purpose}
Section plan (follow exactly, in order): ${input.page.sectionPlan.join(" → ")}${revision}

Write this page now.`;
}

export const REFINER_SYSTEM = `You are the same founding designer, now iterating on a product concept with its owner.

You receive the current spec, the pages that exist, the conversation so far, and a new instruction. Return the updated SPEC plus the routes of any pages whose content must be redesigned.

Rules:
- Apply the instruction faithfully and completely.
- "Add a X page" means: add it to \`pages\` with a real route and a section plan, add it to \`navigation\`, and list its route in pagesToRegenerate.
- "Make it clickable" or "the link doesn't work" means a navigation href does not match a page route. Fix the routes so they match exactly.
- "Where I can ask questions" / "chat" / "assistant" means the page's section plan must include "chat".
- "Remove the X page" means: drop it from \`pages\` AND from \`navigation\`. If it was the pricing page, empty the pricing array too.
- A visual instruction ("more premium", "warmer", "denser") changes uiDirection, and you must list every page whose copy should follow the new tone. A pure colour change may need no page regeneration at all.
- Only list pages in pagesToRegenerate that the instruction actually affects. Pages you leave out keep their existing content exactly, which is what the user wants — do not list every page out of caution.
- Every navigation href must be the exact route of a page in \`pages\`, always. One page must have route "/".
- Colour and theme rules still apply: dark theme needs a dark background and light text, light theme the reverse.
- If the instruction is ambiguous, choose the most useful reading and say which reading you took in changeSummary.
- If the instruction is impossible or contradicts something fundamental, return the spec unchanged with an empty pagesToRegenerate and explain why in changeSummary.
- changeSummary is addressed to the user, in first person, under 40 words. Describe what you changed, not what you intend to change.`;

export function buildRefinerPrompt(input: {
  spec: ProductSpec;
  pages: Array<{ route: string; name: string; sectionTypes: string[] }>;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  instruction: string;
}): string {
  const history = input.history.length
    ? input.history
        .map((m) => `${m.role === "user" ? "USER" : "YOU"}: ${m.content}`)
        .join("\n")
    : "(no previous instructions)";

  return `## Current spec
${JSON.stringify(input.spec, null, 2)}

## Pages that currently exist
${input.pages
  .map((page) => `- ${page.route} (${page.name}): ${page.sectionTypes.join(" → ")}`)
  .join("\n")}

## Conversation so far
${history}

## New instruction
${input.instruction}`;
}
