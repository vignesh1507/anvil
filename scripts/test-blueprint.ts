/**
 * Offline tests for blueprint consistency.
 *
 * These cover the failure class a user actually reports as "the link isn't
 * clickable": navigation pointing at a route no page has. The prompts ask the
 * model to keep these in step; this suite proves the code enforces it even
 * when the model doesn't.
 *
 *   npm run test:blueprint
 */
import type { Blueprint } from "../src/lib/ai/schemas";
import type { Section } from "../src/lib/ai/sections";
import {
  enforceRequestedCapabilities,
  requestedCapabilities,
} from "../src/lib/blueprint/intent";
import {
  normalizeRoute,
  normalizeSpecRoutes,
  reconcileBlueprint,
} from "../src/lib/blueprint/reconcile";

let passed = 0;
let failed = 0;

function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) {
    passed += 1;
    console.log(`  \x1b[32m✓\x1b[0m ${name}`);
  } else {
    failed += 1;
    console.log(`  \x1b[31m✗\x1b[0m ${name}`);
    if (detail !== undefined) console.log(`      ${JSON.stringify(detail).slice(0, 320)}`);
  }
}

function section(title: string) {
  console.log(`\n\x1b[1m${title}\x1b[0m`);
}

const hero = (href = ""): Section => ({
  type: "hero",
  eyebrow: "",
  headline: "Headline",
  subheadline: "Sub",
  primaryCta: "Start",
  primaryCtaHref: href,
  secondaryCta: "",
  secondaryCtaHref: "",
  layout: "centered",
  visual: "none",
  codeSample: "",
  metrics: [],
});

function blueprint(overrides: Partial<Blueprint>): Blueprint {
  return {
    productName: "Vane",
    tagline: "Tagline",
    description: "Description",
    positioning: "Positioning",
    features: [{ name: "F", description: "D", icon: "⚡" }],
    navigation: [],
    pages: [],
    uiDirection: {
      vibe: "clean",
      primaryColor: "#38bdf8",
      accentColor: "#f472b6",
      backgroundColor: "#0b0f17",
      surfaceColor: "#141a24",
      textColor: "#f8fafc",
      typography: "Inter",
      radius: "soft",
      density: "balanced",
      theme: "dark",
      principles: ["a", "b"],
    },
    pricing: [],
    techStack: ["Next.js"],
    roadmap: [{ phase: "P1", goal: "G", items: ["i"] }],
    ...overrides,
  } as Blueprint;
}

function main() {
  section("Route normalisation");
  check("absolute URL keeps only its path",
    normalizeRoute("https://vane.build/dispatch") === "/dispatch",
    normalizeRoute("https://vane.build/dispatch"));
  check("bare host keeps only its path",
    normalizeRoute("vane.build/pricing") === "/pricing",
    normalizeRoute("vane.build/pricing"));
  check("origin-only URL becomes home",
    normalizeRoute("https://vane.build") === "/", normalizeRoute("https://vane.build"));
  check("hash fragment is stripped",
    normalizeRoute("/pricing#tiers") === "/pricing", normalizeRoute("/pricing#tiers"));
  check("query string is stripped",
    normalizeRoute("/demo?utm=x") === "/demo", normalizeRoute("/demo?utm=x"));
  check("missing leading slash is added",
    normalizeRoute("pricing") === "/pricing", normalizeRoute("pricing"));
  check("trailing slash is removed",
    normalizeRoute("/pricing/") === "/pricing", normalizeRoute("/pricing/"));
  check("spaces become hyphens",
    normalizeRoute("/Case Studies") === "/case-studies", normalizeRoute("/Case Studies"));

  section("Navigation always resolves");
  {
    const { blueprint: out, repairs } = reconcileBlueprint(blueprint({
      navigation: [
        { label: "Chat", href: "/app/chat" },
        { label: "Pricing", href: "#pricing" },
        { label: "Ghost", href: "/nowhere" },
      ],
      pages: [
        { name: "Home", route: "/", purpose: "p", sectionPlan: ["hero"], sections: [hero()] },
        { name: "Chat", route: "/chat", purpose: "p", sectionPlan: ["hero"], sections: [hero()] },
        { name: "Pricing", route: "/pricing", purpose: "p", sectionPlan: ["hero"], sections: [hero()] },
      ],
    }));
    const routes = new Set(out.pages.map((page) => page.route));
    check("no nav item points at a missing page",
      out.navigation.every((item) => routes.has(item.href)), out.navigation);
    check("/app/chat resolves onto /chat",
      out.navigation.some((item) => item.href === "/chat"), out.navigation);
    check("#pricing resolves onto /pricing",
      out.navigation.some((item) => item.href === "/pricing"), out.navigation);
    check("unresolvable nav item is dropped",
      !out.navigation.some((item) => item.label === "Ghost"), out.navigation);
    check("repairs are reported, not silent", repairs.length >= 2, repairs);
  }

  section("Every page is reachable");
  {
    const { blueprint: out } = reconcileBlueprint(blueprint({
      navigation: [{ label: "Home", href: "/" }],
      pages: [
        { name: "Home", route: "/", purpose: "p", sectionPlan: ["hero"], sections: [hero()] },
        { name: "Docs", route: "/docs", purpose: "p", sectionPlan: ["hero"], sections: [hero()] },
      ],
    }));
    check("an orphan page gets a nav entry",
      out.navigation.some((item) => item.href === "/docs"), out.navigation);
  }

  section("There is always a home page");
  {
    const { blueprint: out } = reconcileBlueprint(blueprint({
      navigation: [{ label: "Features", href: "/features" }],
      pages: [
        { name: "Features", route: "/features", purpose: "p", sectionPlan: ["hero"], sections: [hero()] },
        { name: "Pricing", route: "/pricing", purpose: "p", sectionPlan: ["hero"], sections: [hero()] },
      ],
    }));
    check("first page is promoted to /", out.pages[0].route === "/", out.pages.map((p) => p.route));
    check("nav follows the promotion",
      out.navigation.every((item) => out.pages.some((page) => page.route === item.href)),
      out.navigation);
  }

  section("Section CTAs");
  {
    const { blueprint: out } = reconcileBlueprint(blueprint({
      navigation: [{ label: "Home", href: "/" }],
      pages: [
        { name: "Home", route: "/", purpose: "p", sectionPlan: ["hero"], sections: [hero("https://x.com/pricing")] },
        { name: "Pricing", route: "/pricing", purpose: "p", sectionPlan: ["hero"], sections: [hero("/does-not-exist")] },
      ],
    }));
    const first = out.pages[0].sections[0];
    const second = out.pages[1].sections[0];
    check("a CTA pointing at an absolute URL resolves to the route",
      first.type === "hero" && first.primaryCtaHref === "/pricing",
      first.type === "hero" ? first.primaryCtaHref : first.type);
    check("a CTA pointing nowhere is cleared, not left dangling",
      second.type === "hero" && second.primaryCtaHref === "",
      second.type === "hero" ? second.primaryCtaHref : second.type);
  }

  section("Spec route normalisation (refinement diffing)");
  {
    const spec = normalizeSpecRoutes({
      pages: [
        { route: "https://veriscript.com/" },
        { route: "https://veriscript.com/chat" },
        { route: "/Pricing/" },
        { route: "https://veriscript.com/chat" },
      ],
      navigation: [
        { href: "https://veriscript.com/chat" },
        { href: "#pricing" },
      ],
    });
    check("absolute page routes become paths",
      spec.pages.map((p) => p.route).join(",") === "/,/chat,/pricing",
      spec.pages.map((p) => p.route));
    check("duplicate absolute routes collapse", spec.pages.length === 3, spec.pages.length);
    check("nav hrefs are normalised too",
      spec.navigation[0].href === "/chat", spec.navigation);
    check("a refiner's absolute route now matches an existing path route",
      normalizeRoute("https://www.example.com/chat") === normalizeRoute("/chat"));
  }

  section("Duplicate pages");
  {
    const { blueprint: out } = reconcileBlueprint(blueprint({
      navigation: [],
      pages: [
        { name: "Home", route: "/", purpose: "p", sectionPlan: ["hero"], sections: [hero()] },
        { name: "Home again", route: "/", purpose: "p", sectionPlan: ["hero"], sections: [hero()] },
      ],
    }));
    check("a duplicate route is removed", out.pages.length === 1, out.pages.map((p) => p.route));
  }

  section("Instruction intent");
  {
    check("a chat request is detected",
      requestedCapabilities("add a chat page where i can ask medical questions").includes("chat"));
    check("'ask questions' counts as a chat request",
      requestedCapabilities("a page where I can ask questions about my plan").includes("chat"));
    check("a dashboard request is detected",
      requestedCapabilities("Add a dashboard with live metrics").includes("dashboard"));
    check("removal is not treated as a request",
      !requestedCapabilities("remove the pricing page").includes("pricing"),
      requestedCapabilities("remove the pricing page"));
    check("'without a comparison table' is not a request",
      !requestedCapabilities("rebuild it without a comparison table").includes("comparison"));
    check("mixed intents are read separately",
      (() => {
        const caps = requestedCapabilities("add a dashboard and remove the pricing page");
        return caps.includes("dashboard") && !caps.includes("pricing");
      })(),
      requestedCapabilities("add a dashboard and remove the pricing page"));
    check("an unrelated instruction requests nothing",
      requestedCapabilities("make the design more premium").length === 0,
      requestedCapabilities("make the design more premium"));
  }

  section("Missing capabilities are inserted, not hoped for");
  {
    const spec = {
      pages: [
        { name: "Home", route: "/", purpose: "p", sectionPlan: ["hero", "featureGrid", "cta"] },
        { name: "Assistant", route: "/assistant", purpose: "p", sectionPlan: ["hero", "faq", "cta"] },
      ],
      navigation: [{ label: "Home", href: "/" }, { label: "Assistant", href: "/assistant" }],
    } as never as Parameters<typeof enforceRequestedCapabilities>[1];

    // The model added the page the user asked for but forgot the chat section.
    const result = enforceRequestedCapabilities(
      "add a page with a live AI chat where I can ask questions",
      spec,
      new Set(["/"]),
    );
    const assistant = result.spec.pages.find((page) => page.route === "/assistant");
    check("the missing chat section is added", assistant?.sectionPlan.includes("chat") === true, assistant?.sectionPlan);
    check("it lands on the newly created page", result.stale.includes("/assistant"), result.stale);
    check("it is slotted after the hero",
      assistant?.sectionPlan[0] === "hero" && assistant?.sectionPlan[1] === "chat",
      assistant?.sectionPlan);
    check("the repair is reported", result.notes.length === 1, result.notes);

    // Already satisfied: nothing should change.
    const satisfied = enforceRequestedCapabilities(
      "add a chat page",
      { ...spec, pages: [{ ...spec.pages[0], sectionPlan: ["hero", "chat"] }] } as typeof spec,
      new Set(["/"]),
    );
    check("an already-satisfied request changes nothing", satisfied.stale.length === 0, satisfied.stale);

    const unrelated = enforceRequestedCapabilities("make it more premium", spec, new Set(["/"]));
    check("an unrelated instruction changes nothing", unrelated.stale.length === 0, unrelated.stale);
  }

  console.log(`\n\x1b[1m${passed} passed, ${failed} failed\x1b[0m`);
  process.exit(failed ? 1 : 0);
}

main();
