import "server-only";

/**
 * Recovers human-readable copy from a client-rendered app's JavaScript bundle.
 *
 * A Vite/CRA/SPA build ships an HTML shell of a few hundred bytes — a `<title>`
 * and an empty `<div id="root">` — with every word of the site living as string
 * literals inside the bundle. Fetching that bundle and pulling the prose out of
 * it recovers the real content without paying for a headless browser.
 *
 * The output is unordered by nature: literals appear in bundler order, not
 * document order. That is fine for a teardown, which cares about *what* the
 * product says, not the sequence it says it in — but the prompt is told so the
 * model doesn't read meaning into the ordering.
 */

/**
 * Anything that betrays code rather than copy.
 *
 * `${` is banned rather than a bare `$` — a bare `$` would also throw away
 * every price on the page, which is some of the most useful copy there is.
 */
const CODE_MARKERS =
  /=>|\bfunction\b|\breturn\b|\btypeof\b|\bvar \b|\bconst \b|className|jsx|props|window\.|\.js\b|\.css\b|\.png\b|\.svg\b|https?:\/\/|\$\{|[{}<>[\]\\`]|;|\|\||&&|\+\+|::|\bnull\b|\bundefined\b/i;

/** Tailwind/CSS fragments, which are long, quoted, and not prose. */
const STYLE_MARKERS =
  /\b(?:px|rem|vh|vw|deg)\b|rgba?\(|#[0-9a-fA-F]{3,8}\b|\b(?:flex|grid|absolute|relative|hidden|rounded|shadow|gap|mx|my|py|pt|pb|text-|bg-|border-|from-|via-|to-|hover:|md:|sm:|lg:)/;

/** Framework warning strings, which are prose but not the site's prose. */
const FRAMEWORK_MARKERS =
  /\b(?:React|ReactDOM|Redux|Preact|Vue|Angular|Svelte|hydrat\w*|Suspense|use[A-Z]\w+|propTypes|route path|Pathnames|child routes|parent routes|URL segment|active listener|DevTools|polyfill|deprecated|Invariant|non-minified|dev environment|createRoot|StrictMode|webpack|chunk)\b/i;

const STRING_LITERAL =
  /"((?:[^"\\\n]|\\.){15,400})"|'((?:[^'\\\n]|\\.){15,400})'|`((?:[^`\\\n$]|\\.){15,400})`/g;

const ROUTE_LITERAL = /"(\/[a-z0-9][a-z0-9\-/#]{0,38})"/g;
const ASSET_EXTENSION = /\.(?:js|mjs|css|png|jpe?g|svg|gif|webp|ico|woff2?|ttf|json|map)$/i;

const MAX_BUNDLES = 4;
const MAX_BUNDLE_BYTES = 2_500_000;
const MAX_TOTAL_BYTES = 6_000_000;
const BUNDLE_TIMEOUT_MS = 12_000;

/** Share of characters that are letters, spaces or sentence punctuation. */
function proseRatio(value: string): number {
  let readable = 0;
  for (const char of value) {
    if (/[a-zA-Z0-9\s.,'’!?&%:·–—$€£₹/-]/.test(char)) readable += 1;
  }
  return readable / value.length;
}

/** DOM event-name dumps: many lowercase words, no sentence punctuation. */
function looksLikeTokenList(value: string): boolean {
  return (
    value.split(/\s+/).length > 4 &&
    value === value.toLowerCase() &&
    !/[.,!?'’:%&-]/.test(value)
  );
}

function isProse(value: string): boolean {
  if (value.length < 15) return false;
  if (value.split(/\s+/).length < 4) return false;
  // Copy starts with a word, not a stray bracket or quote from minified code.
  if (!/^[A-Za-z]/.test(value)) return false;
  // Either a real sentence, or a title-cased fragment like a heading.
  if (!/[.,!?'’:;—–]/.test(value) && !/^[A-Z]/.test(value)) return false;
  if (CODE_MARKERS.test(value) || STYLE_MARKERS.test(value)) return false;
  if (FRAMEWORK_MARKERS.test(value) || looksLikeTokenList(value)) return false;
  return proseRatio(value) >= 0.93;
}

export type BundleHarvest = {
  /** Copy recovered from the bundle, in bundler order. */
  strings: string[];
  /** Router paths found in the bundle — the site's real navigation. */
  routes: string[];
  /** Absolute URLs of the bundles that were actually read. */
  sources: string[];
};

function harvest(source: string): { strings: string[]; routes: string[] } {
  const strings: string[] = [];
  const seen = new Set<string>();

  for (const match of source.matchAll(STRING_LITERAL)) {
    const raw = match[1] ?? match[2] ?? match[3] ?? "";
    const value = raw.replace(/\\'/g, "'").replace(/\\"/g, '"').trim();
    if (!isProse(value)) continue;

    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    strings.push(value);
    if (strings.length >= 400) break;
  }

  const routes = new Set<string>();
  for (const match of source.matchAll(ROUTE_LITERAL)) {
    const route = match[1];
    if (ASSET_EXTENSION.test(route)) continue;
    if (route === "/") continue;
    routes.add(route);
    if (routes.size >= 25) break;
  }

  return { strings, routes: [...routes].sort() };
}

/**
 * Fetches the same-origin scripts a page loads and mines them for copy.
 *
 * Cross-origin scripts are skipped deliberately: they are analytics, chat
 * widgets and CDN vendor bundles, none of which contain the site's own words.
 */
export async function harvestBundles(
  pageUrl: URL,
  scriptUrls: string[],
): Promise<BundleHarvest> {
  const candidates: URL[] = [];

  for (const candidate of scriptUrls) {
    let resolved: URL;
    try {
      resolved = new URL(candidate, pageUrl);
    } catch {
      continue;
    }
    if (resolved.origin !== pageUrl.origin) continue;
    if (candidates.some((existing) => existing.href === resolved.href)) continue;
    candidates.push(resolved);
    if (candidates.length >= MAX_BUNDLES) break;
  }

  const strings: string[] = [];
  const routes = new Set<string>();
  const sources: string[] = [];
  const seen = new Set<string>();
  let totalBytes = 0;

  for (const candidate of candidates) {
    if (totalBytes >= MAX_TOTAL_BYTES) break;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), BUNDLE_TIMEOUT_MS);
    try {
      const response = await fetch(candidate, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; AnvilBot/1.0; +https://anvil.app/bot)",
        },
      });
      if (!response.ok) continue;

      const buffer = await response.arrayBuffer();
      if (buffer.byteLength > MAX_BUNDLE_BYTES) continue;
      totalBytes += buffer.byteLength;

      const found = harvest(new TextDecoder("utf-8").decode(buffer));
      if (found.strings.length === 0 && found.routes.length === 0) continue;

      sources.push(candidate.href);
      for (const value of found.strings) {
        const key = value.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        strings.push(value);
      }
      for (const route of found.routes) routes.add(route);
    } catch {
      // One unreachable bundle shouldn't sink the whole recovery attempt.
      continue;
    } finally {
      clearTimeout(timeout);
    }
  }

  return { strings, routes: [...routes].sort(), sources };
}
