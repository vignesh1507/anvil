import "server-only";

import * as cheerio from "cheerio";

import { harvestBundles } from "@/lib/scrape/bundle-text";

export type SiteExtract = {
  url: string;
  finalUrl: string;
  title: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  headings: string[];
  navLinks: string[];
  buttons: string[];
  /** Text that looks like pricing, pulled out so the model can't miss it */
  pricingHints: string[];
  bodyText: string;
  truncated: boolean;
  /**
   * "server" when the page shipped its own copy; "client-bundle" when the HTML
   * was an empty shell and the copy was recovered from the app's JavaScript.
   */
  renderMode: "server" | "client-bundle";
  /** Bundles read when `renderMode` is "client-bundle". */
  bundleSources: string[];
  fetchedAt: string;
};

export class ScrapeError extends Error {
  constructor(
    message: string,
    readonly status: number = 400,
  ) {
    super(message);
    this.name = "ScrapeError";
  }
}

const MAX_BODY_CHARS = 18_000;
/**
 * Below this much readable text the page is almost certainly a client-rendered
 * shell rather than a thin page, so it's worth going after the bundle.
 */
const THIN_CONTENT_CHARS = 400;
const FETCH_TIMEOUT_MS = 15_000;
const MAX_RESPONSE_BYTES = 4_000_000;

/** Blocks SSRF against loopback / link-local / RFC1918 space. */
function assertPublicHost(hostname: string) {
  const host = hostname.toLowerCase();
  const isPrivate =
    host === "localhost" ||
    host === "0.0.0.0" ||
    host.endsWith(".localhost") ||
    host.endsWith(".internal") ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host === "[::1]" ||
    host === "::1";

  if (isPrivate) {
    throw new ScrapeError("That host isn't publicly reachable.", 400);
  }
}

export function normalizeUrl(input: string): URL {
  const trimmed = input.trim();
  if (!trimmed) throw new ScrapeError("Enter a website URL.");

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new ScrapeError(`"${input}" isn't a valid URL.`);
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ScrapeError("Only http and https URLs are supported.");
  }
  if (!url.hostname.includes(".")) {
    throw new ScrapeError(`"${input}" isn't a valid URL.`);
  }
  assertPublicHost(url.hostname);
  return url;
}

function collapse(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function unique(values: string[], limit: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const clean = collapse(value);
    if (!clean || clean.length > 200) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Fetches a page and reduces it to the signal an LLM actually needs.
 *
 * Sending raw HTML would blow the context window and bury the useful copy in
 * markup, so this keeps structure (headings, nav, CTAs, pricing) separate from
 * the flattened body text.
 */
export async function fetchSite(rawUrl: string): Promise<SiteExtract> {
  const url = normalizeUrl(rawUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        // Plenty of marketing sites serve a bot-hostile page without this.
        "User-Agent":
          "Mozilla/5.0 (compatible; AnvilBot/1.0; +https://anvil.app/bot)",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
  } catch (error) {
    clearTimeout(timeout);
    if ((error as Error).name === "AbortError") {
      throw new ScrapeError("That site took too long to respond.", 504);
    }
    throw new ScrapeError(
      `Couldn't reach ${url.hostname}. Check the URL and try again.`,
      502,
    );
  }
  clearTimeout(timeout);

  if (!response.ok) {
    throw new ScrapeError(
      `${url.hostname} responded with ${response.status}.`,
      response.status === 404 ? 404 : 502,
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("html") && !contentType.includes("text")) {
    throw new ScrapeError(
      `That URL returned ${contentType || "an unknown type"}, not a web page.`,
    );
  }

  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > MAX_RESPONSE_BYTES) {
    throw new ScrapeError("That page is too large to analyze.", 413);
  }
  const html = new TextDecoder("utf-8").decode(buffer);

  const $ = cheerio.load(html);

  // Collected before the strip below, since that removes the very <script>
  // tags a client-rendered site keeps all of its copy behind.
  const scriptUrls = [
    ...$("script[src]")
      .map((_, el) => $(el).attr("src") ?? "")
      .get(),
    ...$('link[rel="modulepreload"][href]')
      .map((_, el) => $(el).attr("href") ?? "")
      .get(),
  ].filter(Boolean);

  $("script, style, noscript, svg, iframe, template").remove();

  let headings = unique(
    $("h1, h2, h3")
      .map((_, el) => $(el).text())
      .get(),
    40,
  );

  let navLinks = unique(
    $("nav a, header a")
      .map((_, el) => $(el).text())
      .get(),
    30,
  );

  const buttons = unique(
    $("button, a.button, a.btn, [role=button], .cta, a[class*=button], a[class*=btn]")
      .map((_, el) => $(el).text())
      .get(),
    20,
  );

  let bodyRaw = collapse($("body").text());
  let renderMode: SiteExtract["renderMode"] = "server";
  let bundleSources: string[] = [];

  // An empty shell means the copy is in the JavaScript, not the HTML. Go get
  // it rather than reporting the page as contentless.
  if (bodyRaw.length < THIN_CONTENT_CHARS && headings.length < 2) {
    const recovered = await harvestBundles(url, scriptUrls);

    if (recovered.strings.length > 0) {
      renderMode = "client-bundle";
      bundleSources = recovered.sources;
      bodyRaw = collapse(recovered.strings.join(" · "));

      // Bundle copy has no document structure, so the longest, most
      // headline-shaped lines stand in for headings.
      headings = unique(
        recovered.strings
          .filter((line) => line.length <= 90)
          .sort((a, b) => b.length - a.length),
        20,
      );

      // Router paths are the site's real navigation.
      navLinks = unique([...navLinks, ...recovered.routes], 30);
    }
  }

  const truncated = bodyRaw.length > MAX_BODY_CHARS;

  const pricingHints = unique(
    bodyRaw
      .split(/(?<=[.!?])\s+|\s{2,}|\s·\s/)
      .filter((sentence) =>
        /(\$|€|£|₹)\s?\d|per month|\/mo\b|\/month|per seat|free trial|pricing|billed annually/i.test(
          sentence,
        ),
      ),
    12,
  );

  return {
    url: rawUrl,
    finalUrl: response.url || url.toString(),
    title: collapse($("title").first().text()),
    metaDescription: collapse($('meta[name="description"]').attr("content") ?? ""),
    ogTitle: collapse($('meta[property="og:title"]').attr("content") ?? ""),
    ogDescription: collapse(
      $('meta[property="og:description"]').attr("content") ?? "",
    ),
    headings,
    navLinks,
    buttons,
    pricingHints,
    bodyText: truncated ? `${bodyRaw.slice(0, MAX_BODY_CHARS)}…` : bodyRaw,
    truncated,
    renderMode,
    bundleSources,
    fetchedAt: new Date().toISOString(),
  };
}

/** Formats an extract into the compact block we hand the model. */
export function renderExtractForPrompt(extract: SiteExtract): string {
  const clientRendered = extract.renderMode === "client-bundle";

  const lines = [
    `URL: ${extract.finalUrl}`,
    clientRendered
      ? `NOTE: This site renders entirely in the browser, so its HTML was empty. The copy below was recovered from the application's JavaScript bundle. It is COMPLETE but UNORDERED — treat it as an unsorted pile of the site's real sentences, and do not infer page structure or emphasis from the order.`
      : `RENDERING: server-rendered HTML`,
    `TITLE: ${extract.title || "(none)"}`,
    `META DESCRIPTION: ${extract.metaDescription || extract.ogDescription || "(none)"}`,
    `OG TITLE: ${extract.ogTitle || "(none)"}`,
    `NAVIGATION: ${extract.navLinks.join(" | ") || "(none found)"}`,
    `CALLS TO ACTION: ${extract.buttons.join(" | ") || "(none found)"}`,
    `HEADINGS:\n${extract.headings.map((h) => `- ${h}`).join("\n") || "(none found)"}`,
    `PRICING SIGNALS:\n${extract.pricingHints.map((p) => `- ${p}`).join("\n") || "(none found)"}`,
    `${clientRendered ? "RECOVERED COPY" : "PAGE TEXT"}:\n${extract.bodyText || "(empty)"}`,
  ];
  return lines.join("\n\n");
}
