/**
 * Offline tests for the client-rendered-site recovery path.
 *
 * These run against a synthetic bundle rather than the network, so they stay
 * deterministic: the thing under test is the prose/noise discrimination, not
 * whether some third-party site is up.
 *
 *   npm run test:scrape
 */
import http from "node:http";

import { harvestBundles } from "../src/lib/scrape/bundle-text";

let passed = 0;
let failed = 0;

function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) {
    passed += 1;
    console.log(`  \x1b[32m✓\x1b[0m ${name}`);
  } else {
    failed += 1;
    console.log(`  \x1b[31m✗\x1b[0m ${name}`);
    if (detail !== undefined) console.log(`      ${JSON.stringify(detail).slice(0, 300)}`);
  }
}

/** A minified bundle with real copy buried in framework and Tailwind noise. */
const FIXTURE = `
var e=function(t){return t};
u.jsx("h1",{className:"text-4xl font-bold leading-tight md:text-6xl bg-gradient-to-r from-blue-400 to-blue-600",children:"We build digital products that perform"});
u.jsx("p",{className:"max-w-2xl text-white/60",children:"Northwind is a SaaS web studio founded by builders who care obsessively about craft."});
const routes=[{label:"Work",href:"/work"},{label:"Pricing",to:"/pricing"},{label:"About",to:"/about"}];
const assets=["/assets/index-a1b2c3.js","/assets/main.css","/logo.png"];
throw Error("React.Children.only expected to receive a single React element child.");
console.warn("Warning: useEffect must not return anything besides a function.");
var evts="mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel";
var msg="Pathnames cannot have embedded double slashes - normalizing";
u.jsx("span",{children:"Plans start at $29 per month, billed annually."});
var css="flex items-center justify-between gap-4 rounded-xl px-6 py-3 shadow-lg";
u.jsx("p",{children:"Every line of code and every pixel serves a clear goal."});
`;

async function main() {
  const server = fixtureServer();
  const port = await server.listen();
  const base = new URL(`http://127.0.0.1:${port}/`);

  console.log("\n\x1b[1mClient-rendered site recovery\x1b[0m");

  const result = await harvestBundles(base, ["/bundle.js"]);
  const joined = result.strings.join(" | ");

  check(
    "recovers the hero headline",
    joined.includes("We build digital products that perform"),
    result.strings,
  );
  check(
    "recovers body copy",
    joined.includes("Northwind is a SaaS web studio"),
    result.strings,
  );
  check(
    "recovers pricing copy",
    joined.includes("Plans start at $29 per month"),
    result.strings,
  );
  check(
    "drops React warnings",
    !/React\.Children|useEffect/.test(joined),
    result.strings.filter((s) => /React|useEffect/.test(s)),
  );
  check(
    "drops router internals",
    !joined.includes("Pathnames"),
    result.strings.filter((s) => s.includes("Pathnames")),
  );
  check(
    "drops DOM event-name dumps",
    !joined.includes("pointercancel"),
    result.strings.filter((s) => s.includes("pointercancel")),
  );
  check(
    "drops Tailwind class strings",
    !/rounded-xl|bg-gradient-to-r/.test(joined),
    result.strings.filter((s) => /rounded-xl|gradient/.test(s)),
  );
  check(
    "recovers router paths as navigation",
    ["/about", "/pricing", "/work"].every((route) => result.routes.includes(route)),
    result.routes,
  );
  check(
    "excludes asset paths from navigation",
    !result.routes.some((route) => /\.(js|css|png)$/.test(route)),
    result.routes,
  );
  check("reports which bundle it read", result.sources.length === 1, result.sources);

  console.log("\n\x1b[1mSafety\x1b[0m");

  const crossOrigin = await harvestBundles(base, [
    "https://cdn.example.com/analytics.js",
  ]);
  check(
    "skips cross-origin scripts",
    crossOrigin.strings.length === 0 && crossOrigin.sources.length === 0,
    crossOrigin,
  );

  const missing = await harvestBundles(base, ["/does-not-exist.js"]);
  check("an unreachable bundle fails soft", missing.strings.length === 0, missing);

  await server.close();

  console.log(`\n\x1b[1m${passed} passed, ${failed} failed\x1b[0m`);
  process.exit(failed ? 1 : 0);
}

/** Serves the fixture bundle locally so the test needs no network. */
function fixtureServer() {
  const server = http.createServer((req, res) => {
    if (req.url === "/bundle.js") {
      res.writeHead(200, { "content-type": "application/javascript" });
      res.end(FIXTURE);
      return;
    }
    res.writeHead(404).end();
  });
  return {
    listen: () =>
      new Promise<number>((resolve) => {
        server.listen(0, "127.0.0.1", () => {
          resolve((server.address() as { port: number }).port);
        });
      }),
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

void main();
