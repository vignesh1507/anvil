import type { Blueprint, ProductSpec } from "@/lib/ai/schemas";
import type { Section } from "@/lib/ai/sections";

/**
 * Makes a concept internally consistent, deterministically.
 *
 * The prompts ask the model to keep navigation, routes and pricing in
 * agreement, and it usually does. "Usually" is why this exists: a nav item
 * pointing at a route that was never created is exactly the dead link a user
 * reports as "it's not clickable", and no amount of prompt wording makes that
 * impossible. Enforcing it in code does.
 *
 * Every repair is reported so it can be surfaced rather than hidden.
 */

export type Reconciliation = {
  blueprint: Blueprint;
  repairs: string[];
};

/**
 * Reduces whatever the model wrote to a clean in-prototype path.
 *
 * Models reach for absolute URLs when they're imagining a real site, so
 * "https://vane.build/dispatch" and "#pricing" both have to come out as
 * routes the preview router can match.
 */
export function normalizeRoute(route: string): string {
  let value = route.trim();
  if (!value) return "/";

  // Absolute URL: keep only the path.
  const absolute = value.match(/^[a-z][a-z0-9+.-]*:\/\/[^/]+(\/.*)?$/i);
  if (absolute) value = absolute[1] ?? "/";

  // Bare host like "vane.build/pricing".
  const bareHost = value.match(/^[a-z0-9-]+(?:\.[a-z0-9-]+)+(\/.*)?$/i);
  if (bareHost) value = bareHost[1] ?? "/";

  value = value.split(/[?#]/)[0] || "/";
  if (!value || value === "/") return "/";

  const withSlash = value.startsWith("/") ? value : `/${value}`;
  const cleaned = withSlash
    .replace(/\/+/g, "/")
    .replace(/\/+$/, "")
    .replace(/\s+/g, "-")
    .toLowerCase();

  return cleaned || "/";
}

/**
 * Normalises every route a spec carries, before anything compares them.
 *
 * The model routinely writes fully-qualified URLs — "https://example.com/chat"
 * — where a path belongs. Left alone those never match the routes already on
 * disk, so a refinement that touched one page looks like it touched all of
 * them and every page gets regenerated: slow, and a chance for copy nobody
 * asked to change to drift.
 */
export function normalizeSpecRoutes<
  T extends {
    pages: Array<{ route: string }>;
    navigation: Array<{ href: string }>;
  },
>(spec: T): T {
  const seen = new Set<string>();
  const pages: T["pages"] = [];

  for (const page of spec.pages) {
    const route = normalizeRoute(page.route);
    if (seen.has(route)) continue;
    seen.add(route);
    pages.push({ ...page, route });
  }

  return {
    ...spec,
    pages,
    navigation: spec.navigation.map((item) => ({
      ...item,
      href: normalizeRoute(item.href),
    })),
  };
}

/** Best-effort match of a stray href onto a real route. */
function resolveHref(
  href: string,
  routes: string[],
  label: string,
): string | null {
  if (!href) return null;
  const target = normalizeRoute(href);
  if (routes.includes(target)) return target;

  // "/app/chat" should still find "/chat", and a label like "Pricing" should
  // find "/pricing" even when the model emitted "#pricing".
  const tail = `/${target.split("/").filter(Boolean).pop() ?? ""}`;
  if (routes.includes(tail)) return tail;

  const fromLabel = normalizeRoute(label);
  if (routes.includes(fromLabel)) return fromLabel;

  const partial = routes.find(
    (route) => route !== "/" && (target.includes(route) || route.includes(target)),
  );
  return partial ?? null;
}

function reconcileSectionHrefs(
  section: Section,
  routes: string[],
  repairs: string[],
): Section {
  if (section.type !== "hero" && section.type !== "cta") return section;

  const fix = (href: string, label: string, field: string): string => {
    if (!href) return "";
    const resolved = resolveHref(href, routes, label);
    if (resolved) return resolved;
    repairs.push(`Dropped ${field} link "${href}" — no such page.`);
    return "";
  };

  if (section.type === "hero") {
    return {
      ...section,
      primaryCtaHref: fix(section.primaryCtaHref, section.primaryCta, "hero CTA"),
      secondaryCtaHref: fix(
        section.secondaryCtaHref,
        section.secondaryCta,
        "hero secondary CTA",
      ),
    };
  }

  return {
    ...section,
    primaryCtaHref: fix(section.primaryCtaHref, section.primaryCta, "CTA"),
  };
}

/**
 * Applies every consistency rule the UI depends on.
 *
 * Order matters: routes are normalised first so that everything downstream
 * compares against the final values.
 */
export function reconcileBlueprint(blueprint: Blueprint): Reconciliation {
  const repairs: string[] = [];

  // 1. Normalise routes and drop duplicates.
  const seenRoutes = new Set<string>();
  const pages = blueprint.pages
    .map((page) => ({ ...page, route: normalizeRoute(page.route) }))
    .filter((page) => {
      if (seenRoutes.has(page.route)) {
        repairs.push(`Removed a duplicate page at ${page.route}.`);
        return false;
      }
      seenRoutes.add(page.route);
      return true;
    });

  // 2. There must be a home page, or the prototype opens on nothing.
  if (pages.length > 0 && !pages.some((page) => page.route === "/")) {
    repairs.push(`Made ${pages[0].name} the home page.`);
    pages[0] = { ...pages[0], route: "/" };
    seenRoutes.add("/");
  }

  const routes = pages.map((page) => page.route);

  // 3. Every nav item must point at a page that exists.
  const navigation: ProductSpec["navigation"] = [];
  for (const item of blueprint.navigation) {
    const resolved = resolveHref(item.href, routes, item.label);
    if (!resolved) {
      repairs.push(`Removed the "${item.label}" nav link — it had no page.`);
      continue;
    }
    if (resolved !== item.href) {
      repairs.push(`Pointed "${item.label}" at ${resolved}.`);
    }
    if (navigation.some((existing) => existing.href === resolved)) continue;
    navigation.push({ label: item.label, href: resolved });
  }

  // 4. Every page should be reachable. A page nothing links to is a dead end.
  for (const page of pages) {
    if (page.route === "/") continue;
    if (navigation.some((item) => item.href === page.route)) continue;
    if (navigation.length >= 6) break;
    repairs.push(`Added "${page.name}" to the navigation so it can be reached.`);
    navigation.push({ label: page.name, href: page.route });
  }

  // 5. Section-level links get the same treatment.
  const linkedPages = pages.map((page) => ({
    ...page,
    sections: page.sections.map((section) =>
      reconcileSectionHrefs(section, routes, repairs),
    ),
  }));

  // 6. Pricing tiers and a pricing surface must agree with each other.
  const hasPricingSection = linkedPages.some((page) =>
    page.sections.some((section) => section.type === "pricing"),
  );
  let pricing = blueprint.pricing;
  if (pricing.length === 0 && hasPricingSection) {
    // The pricing section carries its own tiers, so mirror them into the spec
    // rather than deleting a section the user can see.
    const section = linkedPages
      .flatMap((page) => page.sections)
      .find((candidate) => candidate.type === "pricing");
    if (section && section.type === "pricing") {
      pricing = section.tiers.map((tier) => ({
        tier: tier.tier,
        price: tier.price,
        cadence: tier.cadence,
        blurb: tier.blurb,
        highlights: tier.highlights.slice(0, 6),
        featured: tier.featured,
      }));
      repairs.push("Synced the pricing tiers from the pricing page.");
    }
  }

  return {
    blueprint: { ...blueprint, pages: linkedPages, navigation, pricing },
    repairs,
  };
}

/** Convenience for the common case where the repair list isn't needed. */
export function reconcile(blueprint: Blueprint): Blueprint {
  return reconcileBlueprint(blueprint).blueprint;
}
