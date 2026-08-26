import type { ProductSpec } from "@/lib/ai/schemas";
import type { SectionType } from "@/lib/ai/sections";

/**
 * Guarantees that an instruction naming a capability actually produces it.
 *
 * The refiner prompt says "a request for chat means the plan must include
 * chat", and it complies most of the time. Most of the time is not good
 * enough for the one thing the user explicitly asked for: an instruction like
 * "add a page where I can ask questions" that comes back without a chat
 * section is indistinguishable, to them, from the feature not working.
 *
 * So the request is parsed for capability keywords and the result is checked
 * against it. If something asked for is missing, it is inserted into the most
 * relevant page's plan and that page is marked for regeneration.
 */

const CAPABILITIES: Array<{ type: SectionType; pattern: RegExp }> = [
  {
    type: "chat",
    pattern:
      /\b(chat|chatbot|assistant|copilot|conversation|ask (?:it |me |questions|anything)|q\s*&\s*a)\b/i,
  },
  {
    type: "dashboard",
    pattern: /\b(dashboard|analytics|metrics|reporting|insights panel)\b/i,
  },
  { type: "pricing", pattern: /\b(pricing|plans|tiers|subscription cost)\b/i },
  {
    type: "form",
    pattern: /\b(contact form|sign[- ]?up form|waitlist|enquiry|inquiry|intake|demo request)\b/i,
  },
  {
    type: "comparison",
    pattern: /\b(comparison|compare|versus|vs\.?|competitor table)\b/i,
  },
  { type: "faq", pattern: /\b(faq|frequently asked)\b/i },
  { type: "testimonials", pattern: /\b(testimonial|review|social proof)\b/i },
  { type: "timeline", pattern: /\b(timeline|roadmap page|history)\b/i },
];

/** Words that turn a mention into a removal. */
const NEGATION = /\b(remove|delete|drop|without|get rid of|no more|take out|hide)\b/i;

/**
 * True when the instruction asks *for* the capability rather than against it.
 *
 * Scoped to the words just before the match so "add a dashboard and remove
 * pricing" is read as two separate intents.
 */
function isAdditive(instruction: string, match: RegExpMatchArray): boolean {
  const index = match.index ?? 0;
  const preceding = instruction.slice(Math.max(0, index - 40), index);
  return !NEGATION.test(preceding);
}

export function requestedCapabilities(instruction: string): SectionType[] {
  const found: SectionType[] = [];
  for (const capability of CAPABILITIES) {
    const match = instruction.match(capability.pattern);
    if (match && isAdditive(instruction, match)) found.push(capability.type);
  }
  return found;
}

/**
 * Picks the page a missing capability should land on.
 *
 * Preference order: a page the refinement just created (the user said "add a
 * page", so that is the page they mean), then a page whose name reads like the
 * capability, then the home page.
 */
function targetPage(
  spec: ProductSpec,
  type: SectionType,
  previousRoutes: Set<string>,
): ProductSpec["pages"][number] | undefined {
  const brandNew = spec.pages.filter((page) => !previousRoutes.has(page.route));
  if (brandNew.length > 0) return brandNew[brandNew.length - 1];

  const named = spec.pages.find((page) =>
    new RegExp(type, "i").test(`${page.name} ${page.route}`),
  );
  if (named) return named;

  return spec.pages.find((page) => page.route === "/") ?? spec.pages[0];
}

export type IntentEnforcement = {
  spec: ProductSpec;
  /** Routes whose plans changed and therefore need regenerating. */
  stale: string[];
  notes: string[];
};

export function enforceRequestedCapabilities(
  instruction: string,
  spec: ProductSpec,
  previousRoutes: Set<string>,
): IntentEnforcement {
  const wanted = requestedCapabilities(instruction);
  if (wanted.length === 0) return { spec, stale: [], notes: [] };

  const pages = spec.pages.map((page) => ({
    ...page,
    sectionPlan: [...page.sectionPlan],
  }));
  const stale = new Set<string>();
  const notes: string[] = [];

  for (const type of wanted) {
    if (pages.some((page) => page.sectionPlan.includes(type))) continue;

    const target = targetPage({ ...spec, pages }, type, previousRoutes);
    if (!target) continue;

    const page = pages.find((candidate) => candidate.route === target.route);
    if (!page) continue;

    // Slot it after the hero so the page still opens with a headline.
    const insertAt = page.sectionPlan[0] === "hero" ? 1 : 0;
    page.sectionPlan.splice(insertAt, 0, type);
    stale.add(page.route);
    notes.push(`Added a ${type} section to ${page.route}, which the request asked for.`);
  }

  return { spec: { ...spec, pages }, stale: [...stale], notes };
}
