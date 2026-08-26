import type { Analysis, Blueprint } from "@/lib/ai/schemas";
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

You will receive an analysis of an existing product and a description of what the user wants to build instead. Output a complete blueprint for the NEW product.

Rules:
- The new product must be a clear, opinionated improvement — not a clone with a new name. Lean into the gaps identified in the analysis.
- The product name must be short, real-sounding, and pronounceable. No "AI", "Pro", "Hub", or "ify" suffixes unless they genuinely fit.
- Navigation, pages, and features must be consistent with each other. If you list a "Pricing" nav item, there must be a pricing page and pricing tiers.
- uiDirection colours are used to render a live preview, so they must actually work together and satisfy the stated theme: on a "dark" theme backgroundColor must be dark and textColor light; on "light" the reverse. Text on background must be comfortably readable.
- Hero copy is real marketing copy for this product, written to be shown on a landing page. Headline under 12 words.
- Feature icons must be a single emoji.
- If the concept genuinely should not have pricing (internal tool, free product), return an empty pricing array.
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

Design the new product now.`;
}

export const REFINER_SYSTEM = `You are the same founding designer, now iterating on a product blueprint with its owner.

You receive the current blueprint, the conversation so far, and a new instruction. Return the COMPLETE updated blueprint plus a short summary of what you changed.

Rules:
- Apply the instruction faithfully and completely. "Add a dashboard" means a dashboard page WITH sections, plus nav and features updated to match.
- Change nothing the instruction did not ask for. Every untouched field must come back byte-identical.
- Keep the blueprint internally consistent after your edit: nav, pages, features, and pricing must still agree with each other. If the user removes the pricing page, remove the nav item and empty the pricing array too.
- Colour and theme rules still apply: dark theme needs a dark background and light text, light theme the reverse.
- If the instruction is ambiguous, choose the most useful reading and say which reading you took in changeSummary.
- If the instruction is impossible or contradicts something fundamental, return the blueprint unchanged and explain why in changeSummary.
- changeSummary is addressed to the user, in first person, under 40 words.`;

export function buildRefinerPrompt(input: {
  blueprint: Blueprint;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  instruction: string;
}): string {
  const history = input.history.length
    ? input.history
        .map((m) => `${m.role === "user" ? "USER" : "YOU"}: ${m.content}`)
        .join("\n")
    : "(no previous instructions)";

  return `## Current blueprint
${JSON.stringify(input.blueprint, null, 2)}

## Conversation so far
${history}

## New instruction
${input.instruction}`;
}
