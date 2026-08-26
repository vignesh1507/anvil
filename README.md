# Anvil

**Turn any website into a product blueprint.**

**Live:** https://anvil-ai-chi.vercel.app  ·  **Repo:** https://github.com/vignesh1507/anvil  ·  **Health:** https://anvil-ai-chi.vercel.app/api/health

Sign up with any email, or use the demo account:
`demo@anvil.app` / `anvil-demo-2026`

Give Anvil a URL and one sentence about what you want to build. It fetches the
page, tears down the product behind it, and generates a complete, buildable
product concept — name, positioning, features, navigation, page-by-page
structure, UI direction with real colours, pricing and a roadmap — which you
then reshape by talking to it in plain English.

Built as a technical assessment. Every model call is schema-constrained and
validated before it is stored, so the UI never has to defend itself against a
hallucinated shape.

---

## Table of contents

- [What it does](#what-it-does)
  - [What "dynamic" means here](#what-dynamic-means-here-concretely)
- [Architecture](#architecture)
  - [Generative UI](#generative-ui)
  - [Client-rendered sites](#client-rendered-sites)
  - [Performance](#performance)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Setup](#setup)
- [Environment variables](#environment-variables)
- [API](#api)
- [Database structure](#database-structure)
- [AI models and prompting](#ai-models-and-prompting)
- [Testing](#testing)
- [Deployment](#deployment)
- [Known limitations](#known-limitations)

---

## What it does

1. **Landing page** (`/`) — hero, live product mockup, how it works, features,
   pricing, CTA, footer.
2. **Auth** (`/signup`, `/login`) — email + password, bcrypt hashes, httpOnly
   JWT session cookie, protected dashboard.
3. **Dashboard** (`/dashboard`) — create projects, see status at a glance,
   reopen or delete previous work.
4. **Analyze** — fetches the site, strips markup, and returns a structured
   teardown: what the product does, target users, core problem, key features,
   business model, strengths, gaps, suggested improvements, proposed MVP, plus
   a confidence rating when the page gives thin signal. Client-rendered sites
   are handled too — see [client-rendered sites](#client-rendered-sites).
5. **Build my product** — turns the teardown into a multi-page, navigable
   prototype. The model chooses the pages, the sections on each page and their
   order, so a developer tool and a consumer-health product come out
   structurally different — see [generative UI](#generative-ui).
6. **Refine by chat** — "make the design more premium", "add a dashboard",
   "remove the pricing page". Each instruction edits the spec and rebuilds only
   the pages it affects, saving a new immutable version.
7. **Live preview** — the concept *running*: navigation routes between pages,
   FAQs expand, tabs switch, forms validate, dashboards draw real charts, and a
   generated chat section talks to the model in the persona the concept wrote
   for itself.

### What "dynamic" means here, concretely

Four different products, four different structures — the model chooses the
pages, the sections on each page, and their order:

```
Stripe   → revenue analytics   /          hero → stats → featureGrid → dashboard → cta
                               /platform  hero → featureSplit → tabs → steps → cta
                               /comparison hero → comparison → testimonials → faq → cta
                               /pricing   hero → pricing → faq → cta

Linear   → field service ops   /          hero → dashboard → featureGrid → comparison → cta
                               /dispatch  hero → tabs → featureSplit → stats → cta
                               /booking   hero → steps → form → faq
                               /pricing   hero → pricing → comparison → faq → cta

GoodRx   → medication copilot  /          hero → featureSplit → stats → testimonials → cta
                               /copilot   chat → faq → cta            ← live AI chat
                               /cabinet   dashboard → featureGrid → steps
                               /pricing   pricing → comparison → faq

Notion   → agency CRM          /          hero → featureSplit → dashboard → testimonials → cta
                               /pipeline  hero → steps → featureGrid → comparison → cta
                               /retainers hero → dashboard → stats → featureSplit → faq
                               /pricing   hero → pricing → faq → cta
```

Themes vary too — dark/sharp/dense for the developer tool, light/soft/balanced
for the clinical one — because `uiDirection` is generated per concept and the
preview is painted from it at runtime.

---

## Architecture

```
                       Browser
                          │
              ┌───────────┴───────────┐
              │  Next.js App Router   │
              │  (React 19 RSC + CSR) │
              └───────────┬───────────┘
                          │
      ┌───────────────────┼────────────────────┐
      │                   │                    │
 proxy.ts            Route handlers      Server components
 (session gate)      /api/*              (read straight from db)
                          │
        ┌─────────────────┼──────────────────┐
        │                 │                  │
   lib/auth          lib/ai            lib/scrape
   jwt · bcrypt      operations        fetch-site
        │            (logging)          (cheerio)
        │                 │                  │
        │            lib/ai/gemini           │
        │            retry · fallback        │
        │            structured output       │
        │                 │                  ▼
        │                 ▼            target website
        │        Google Gemini API
        ▼
   ┌─────────────────────────────────────────┐
   │ Postgres (drizzle-orm)                  │
   │ users · projects · analyses ·           │
   │ blueprints · messages · ai_requests     │
   └─────────────────────────────────────────┘
```

**Layering.** Route handlers do auth, validation and rate limiting, then
delegate: `lib/scrape` for fetching, `lib/ai/operations` for model calls,
`lib/projects` for data access. Nothing below the route layer knows about HTTP.

**Request flow for an analysis:**

1. `POST /api/projects/:id/analyze`
2. `requireSession()` → 401 if absent; `getOwnedProject()` → 404 if not yours
3. per-user sliding-window rate limit
4. `fetchSite()` — SSRF-guarded fetch, 15s timeout, 4MB cap, cheerio extraction,
   falling back to bundle mining for a client-rendered shell
5. guard: a page with almost no readable text fails loudly rather than
   producing a confident teardown of nothing
6. `analyzeProduct()` → Gemini with a JSON schema derived from the Zod schema
7. Zod `safeParse` on the result; retry, then fall back to the secondary model
8. persist the raw extract **and** the parsed analysis; log the call to
   `ai_requests` with model, latency and token counts
9. return

**Error handling.** Every route body is wrapped in `try/catch` funnelling into
`handleApiError`, which maps `AppError`, `ZodError`, `ScrapeError` and `AiError`
onto correct status codes with user-safe messages, and turns anything else into
a logged 500 with a generic body. No stack trace or connection string can reach
a client.

**Security.**

- Passwords: bcrypt, cost 12. Login returns one message for both "no such user"
  and "wrong password" so the endpoint can't enumerate accounts.
- Sessions: HS256 JWT in an httpOnly, SameSite=Lax cookie, `Secure` in
  production, 7-day expiry.
- Authorisation: every project query filters on `user_id` in SQL. `proxy.ts` is
  a redirect convenience, not the boundary — bypassing it still yields 401/404.
- Ownership failures return **404, not 403**, so project ids can't be probed.
- SSRF: outbound fetches reject loopback, link-local and RFC1918 hosts, and
  non-HTTP schemes.
- Rate limits per user on every AI endpoint, and per IP on auth.

### Generative UI

The first version of this rendered every concept into one fixed layout — nav,
hero, feature grid, pricing, footer — and only swapped the words and colours.
Every product came out looking like every other product, nothing was clickable,
and "add a chat page" could only ever add a nav label because there was no page
to route to. That is a template, not a design.

What replaced it:

**A section vocabulary.** Eighteen section types (`src/lib/ai/sections.ts`) —
hero, feature grid, feature split, steps, stats, testimonials, logo wall, FAQ,
pricing, CTA, comparison table, chat, dashboard, form, gallery, timeline, tabs,
prose. Each has a Zod schema and exactly one renderer, tied together by an
exhaustive `switch` so the two can't drift.

**Two-phase generation.**

| Phase | Produces | Calls |
| --- | --- | --- |
| 1 — spec | identity, features, navigation, UI direction, pricing, roadmap, and a *plan* of section types per page | 1 |
| 2 — pages | the actual content of each page | 1 per page, in parallel |

Splitting it buys three things: no single call has to emit every page, so there
is no output-token cliff; wall-clock time stops growing with page count; and a
refinement can regenerate only the pages an instruction touches while carrying
the rest over byte-identical. "Add a chat page" rebuilds one page in ~17s
instead of five in ~66s.

**Per-page tuple schemas.** Phase 2's schema is built from that page's section
plan as a tuple of exactly those types. Gemini rejects the full 18-variant union
nested in an array outright, and a tuple is a fraction of the size — but the
better property is that the plan becomes structurally binding, so the layout
decided in phase 1 is the layout that renders.

**Deterministic reconciliation.** `src/lib/blueprint/reconcile.ts` runs after
every generation: routes are normalised (the model writes
`https://example.com/chat` where `/chat` belongs), navigation is forced to
resolve against real pages, orphan pages are linked, duplicate routes are
dropped, there is always exactly one `/`, and section CTAs pointing nowhere are
cleared rather than left dangling. Prompts *ask* for consistency; this
*guarantees* it, and every repair is reported rather than hidden.

**Intent enforcement.** `src/lib/blueprint/intent.ts` parses the instruction
for capability keywords — chat, dashboard, form, comparison, pricing, FAQ — and
checks the result against it, skipping anything phrased as a removal. When the
model adds the page you asked for but forgets the section that makes it useful,
the section is inserted into that page's plan and the page is rebuilt. The
prompt asks; this makes sure.

**Real interactivity.** A `chat` section is a working feature, not a picture of
one: the persona the concept wrote for its own assistant becomes the system
instruction at `/api/projects/:id/preview-chat`, so it answers as that product
would.

---

### Client-rendered sites

A Vite/CRA/SPA build serves an HTML shell of a few hundred bytes — a `<title>`
and an empty `<div id="root">` — with every word of the site living as string
literals inside its JavaScript bundle. A naive scraper reports such a site as
empty.

When the HTML yields under 400 characters of text and fewer than two headings,
`fetchSite` falls back to `harvestBundles`: it reads the same-origin scripts the
page loads and mines them for prose, using four filters in series —

| Filter | Rejects |
| --- | --- |
| code markers | `=>`, `function`, `className`, `${`, brackets, semicolons, URLs |
| style markers | Tailwind classes, hex colours, `rgba(`, CSS units |
| framework markers | React/Redux/router warning strings, `useEffect`, `Pathnames` |
| prose ratio | anything under 93% letters, spaces, digits and sentence punctuation |

plus structural rules: must start with a letter, at least four words, and either
real punctuation or a capitalised first letter (which is what separates a
heading from a dump of DOM event names). Router path literals are collected
separately and become the site's navigation.

Cross-origin scripts are skipped deliberately — those are analytics, chat
widgets and vendor bundles, none of which contain the site's own words.

The recovered copy has no document order, so the prompt says so explicitly and
tells the model not to infer structure or emphasis from the sequence.

No headless browser is involved: one extra HTTP request, ~100ms, and it runs
inside a normal serverless function.

---

## Tech stack

Every version below is what the repo actually pins.

### Runtime and framework

| | Version | Why this choice |
| --- | --- | --- |
| **Next.js** | `16.3.3` (App Router, Turbopack) | One deploy unit for UI and API. Server Components read Postgres directly with no client round-trip, and route handlers give first-class API endpoints without a second service. |
| **React** | `19.2.8` | Server Components, and `useActionState`-era form handling. |
| **TypeScript** | `5.x`, `strict` | The model boundary is the riskiest surface in this app; types plus Zod make it tractable. |
| **Node** | `22.x` | Native `fetch`, `getSetCookie()`, and top-level `--env-file` for scripts. |

### Data layer

| | Version | Why this choice |
| --- | --- | --- |
| **PostgreSQL** | `18` local / Supabase `ap-south-1` in production | JSONB for model output, real foreign keys and `ON DELETE CASCADE` for everything else. |
| **Drizzle ORM** | `0.45.2` | Typed SQL without a query-builder abstraction to fight. Migrations are plain, readable `.sql` files in `drizzle/`, not a proprietary format. |
| **drizzle-kit** | `0.31.10` | Schema diffing and migration generation. |
| **postgres** (`postgres.js`) | `3.4.9` | Driver. Pool is memoised on `globalThis` so dev hot-reload doesn't exhaust connections; prepared statements auto-disable on pooled hosts. |

### Auth and security

| | Version | Why this choice |
| --- | --- | --- |
| **bcryptjs** | `3.0.3` | Password hashing at cost 12. Pure JS, so no native build step on Vercel. |
| **jose** | `6.2.10` | HS256 session JWTs. Edge-runtime safe, which is what lets `proxy.ts` verify a session without touching the database. |

No Auth0/Clerk/Supabase Auth: the whole flow is ~120 readable lines, and nobody
needs a third-party account to run or grade this repo.

### AI

| | Version | Why this choice |
| --- | --- | --- |
| **Google Gemini** | `gemini-3.7-flash` primary, `gemini-2.5-flash` fallback | Native `responseJsonSchema` structured output, and fast enough that a four-page concept builds in ~24s. Called over REST — no SDK, so the retry, fallback and schema-relaxation logic is all visible in `src/lib/ai/gemini.ts`. |
| **Zod** | `4.4.3` | One schema does three jobs: runtime validation of model output, TypeScript types for the UI, and (via `z.toJSONSchema`) the JSON Schema handed to Gemini. |

### Frontend

| | Version | Why this choice |
| --- | --- | --- |
| **Tailwind CSS** | `4.x` | Design tokens live in `globals.css` under `@theme`, so the app's own chrome is token-driven. Generated previews deliberately use **inline styles** instead — their palette is data that changes on every refinement, so it can't be a compiled class. |
| **lucide-react** | `1.34.0` | Icons. |
| **Instrument Sans / JetBrains Mono** | via `next/font` | Self-hosted, no layout shift. |

### Tooling

| | Version | Notes |
| --- | --- | --- |
| **ESLint** | `9.x` + `eslint-config-next` | Caught two real bugs: JSX built inside a `try/catch` (where a render error escapes the handler) and a `setState` inside an effect that should have been derived state. |
| **tsx** | `4.23.12` | Runs the TypeScript test scripts directly, no build step. |
| **Vercel** | `iad1` | Hosting. `maxDuration = 120` on the AI routes. |

### Deliberately not used

- **No component library.** Every element is hand-built, because generated
  previews need to be painted from model-chosen colours at runtime.
- **No state manager.** Server Components plus local `useState` cover it.
- **No test framework.** The suites are plain TypeScript driving the real HTTP
  API and real model calls — a mocked LLM would hide the failures that actually
  matter here.
- **No headless browser**, despite the scraper handling client-rendered sites.
  See [client-rendered sites](#client-rendered-sites).

### Performance

Measured against production, from the `ai_requests` table the app writes itself:

| Operation | Model calls | Wall clock |
| --- | --- | --- |
| Analyze | 1 | ~8–14s |
| Build | 1 spec + 1 per page, pages in parallel | ~24s for a 4-page concept |
| Refine (scoped) | 1 refiner + 1 per stale page | ~17s |
| Prototype chat turn | 1 | ~3–4s |

Two changes account for most of that. Designing pages in parallel means build
time scales with the *slowest page* rather than the page count. And separating
design preferences from hard validation bounds removed a retry cascade that was
costing 50s per failure — build went from **85s to 24s**, and a scoped
refinement from **66s to 17s** once routes were normalised before diffing.

---

## Repository layout

```
src/
  app/
    page.tsx                     landing page
    (auth)/login | signup        auth pages
    dashboard/                   project list + workspace (force-dynamic)
    api/
      auth/{signup,login,logout,me}
      projects/                  list + create
      projects/[id]/             detail + delete
      projects/[id]/analyze      scrape + teardown
      projects/[id]/build        two-phase concept generation
      projects/[id]/chat         refinement
      projects/[id]/preview-chat the assistant inside a generated prototype
      health/                    process + database liveness
    proxy.ts                     edge session gate (redirect convenience only)

  lib/
    ai/
      gemini.ts                  REST client: retry, model fallback, schema relaxation
      schemas.ts                 analysis, product spec, page, blueprint, refinement
      sections.ts                the 18-type section vocabulary
      prompts.ts                 the four system prompts
      operations.ts              two-phase build, surgical refine, ai_requests logging
    blueprint/
      reconcile.ts               deterministic route/nav/pricing consistency
      intent.ts                  guarantees a requested capability appears
    scrape/
      fetch-site.ts              SSRF-guarded fetch + cheerio extraction
      bundle-text.ts             prose recovery from client-rendered bundles
    auth/{jwt,session,password,guard}.ts
    db/{index,schema}.ts
    {env,http,projects,rate-limit,validation,api-client}.ts

  components/
    landing/                     marketing sections
    dashboard/                   workspace, panels, chat
    preview/
      concept-preview.tsx        the prototype router
      theme.ts                   derives a full palette from the model's colours
      section-renderer.tsx       exhaustive switch over section types
      sections/                  static + interactive renderers

scripts/
  migrate.ts        applies drizzle migrations
  test-api.ts       86 assertions, live HTTP + live model
  test-blueprint.ts 36 assertions, offline
  test-scrape.ts    12 assertions, offline
```

---

## Setup

Requirements: Node 20+, a PostgreSQL 14+ database, a
[Google AI Studio API key](https://aistudio.google.com/apikey).

```bash
git clone <repo-url>
cd anvil
npm install

cp .env.example .env.local
# fill in DATABASE_URL, AUTH_SECRET, GEMINI_API_KEY

createdb anvil          # if you're using a local Postgres
npm run db:migrate      # applies drizzle/*.sql

npm run dev             # http://localhost:3000
```

Generate a session secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Production build (also type-checks) |
| `npm start` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run db:generate` | Generate a migration from schema changes |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Drizzle Studio |
| `npm test` | End-to-end API suite against a running server |
| `npm run test:scrape` | Offline tests for client-rendered-site recovery |
| `npm run test:blueprint` | Offline tests for route and navigation consistency |

---

## Environment variables

| Name | Required | Default | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | — | Postgres connection string. TLS is required automatically for any non-localhost host. |
| `AUTH_SECRET` | yes | — | HS256 signing key for session JWTs. Must be ≥ 32 chars. |
| `GEMINI_API_KEY` | yes | — | Google AI Studio key. |
| `GEMINI_MODEL` | no | `gemini-3.7-flash` | Primary model. |
| `GEMINI_FALLBACK_MODEL` | no | `gemini-2.5-flash` | Used when the primary keeps failing. |
| `APP_URL` | no | `http://localhost:3000` | Public origin, used for absolute metadata URLs. |

`src/lib/env.ts` reads these through lazy getters that throw a named, actionable
error on first access — a missing variable fails at the first request that needs
it, not silently at build time, and never as `undefined` deep in a query.

---

## API

All endpoints return JSON. Failures are `{ error, code, details? }`.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/signup` | — | Create an account, set session cookie |
| `POST` | `/api/auth/login` | — | Sign in |
| `POST` | `/api/auth/logout` | — | Clear the session cookie |
| `GET` | `/api/auth/me` | — | Current session or `null` |
| `GET` | `/api/projects` | ✓ | List the caller's projects with counts |
| `POST` | `/api/projects` | ✓ | Create a project (normalises the URL) |
| `GET` | `/api/projects/:id` | ✓ | Full detail: analysis, latest blueprint, transcript |
| `DELETE` | `/api/projects/:id` | ✓ | Delete, cascading to all child rows |
| `POST` | `/api/projects/:id/analyze` | ✓ | Scrape + analyse (live model call) |
| `POST` | `/api/projects/:id/build` | ✓ | Generate blueprint v1 from the analysis |
| `POST` | `/api/projects/:id/chat` | ✓ | Apply an instruction, save a new version |
| `POST` | `/api/projects/:id/preview-chat` | ✓ | Talk to the assistant inside a generated prototype |
| `GET` | `/api/health` | — | Process and database liveness |

Status codes used deliberately: `401` unauthenticated, `404` unknown **or not
yours**, `409` out-of-order (build before analyse), `422` validation,
`429` rate-limited, `502` upstream (site unreachable or model failed).

---

## Database structure

```
users
  id uuid pk · email text unique · name text · password_hash text · created_at

projects
  id uuid pk · user_id → users.id (cascade) · name · website_url
  description · target_customer · status (draft|analyzed|built)
  created_at · updated_at                          idx(user_id)

analyses
  id uuid pk · project_id → projects.id (cascade)
  source_url · extract jsonb · result jsonb · model · created_at
                                                   idx(project_id)

blueprints                       -- immutable version history
  id uuid pk · project_id → projects.id (cascade)
  version int · spec jsonb · instruction · change_summary · model · created_at
                                    unique(project_id, version)

messages                         -- chat transcript
  id uuid pk · project_id → projects.id (cascade)
  role (user|assistant) · content · blueprint_version · created_at
                                                   idx(project_id)

ai_requests                      -- observability
  id uuid pk · user_id → users.id (set null) · project_id → projects.id (cascade)
  kind (analyze|build|refine) · model · status (ok|error)
  latency_ms · prompt_tokens · output_tokens · error · created_at
                                                   idx(user_id)
```

Two decisions worth calling out:

- **`analyses.extract` stores the raw scrape** alongside the model's output. If a
  teardown looks wrong you can see exactly what the model was given.
- **Blueprints are append-only.** A refinement never mutates a row, so the full
  concept history survives and rollback is a read, not a migration.

---

## AI models and prompting

- **Primary:** `gemini-3.7-flash`. **Fallback:** `gemini-2.5-flash`.
- **Structured output.** Zod schemas in `src/lib/ai/schemas.ts` are converted
  with `z.toJSONSchema()` and passed as Gemini's `responseJsonSchema`. The same
  schema then validates the response. One source of truth for the model
  contract, the TypeScript types and the runtime guard.
- **Four roles, four temperatures.** Analysis is extraction → `0.25`. Spec
  concepting benefits from range → `0.85`. Page copy has to feel alive → `0.85`.
  Refinement must leave untouched fields alone → `0.35`. The prototype's own
  assistant runs at `0.7`.
- **Constraints are relaxed on the wire, enforced on the way in.** Gemini
  budgets how many states a response schema can expand into and rejects the
  request past that ceiling, so `relaxJsonSchema` strips array bounds, patterns
  and numeric ranges and restates each one in the field's description. Zod still
  validates against the unrelaxed schema, so nothing is actually loosened —
  the decoder just stops having to guarantee what the validator already checks.
- **Resilience.** Transient HTTP failures retry with exponential backoff; a
  schema violation gets exactly one more attempt; then the fallback model takes
  over. `finishReason: MAX_TOKENS` and safety blocks produce specific,
  actionable messages rather than "something went wrong".
- **Refinement returns a spec plus a list of stale pages, not a patch and not
  the whole thing.** A diff format needs its own parser and lets the model
  half-apply a change; regenerating everything is slow and lets untouched copy
  drift. Naming which pages went stale keeps the edit surgical, and pages left
  off that list are carried over from the database untouched — a property of the
  pipeline rather than a request in a prompt.

The prompts themselves, and why they are written the way they are, are in
[`PROMPTS.md`](./PROMPTS.md).

---

## Testing

`scripts/test-api.ts` drives the real HTTP API exactly as the browser does —
cookie jars per identity, no test doubles, live Gemini calls.

```bash
npm run dev     # in one shell
npm test        # in another
```

`scripts/test-scrape.ts` is offline and hermetic: it serves a synthetic minified
bundle from a local HTTP server and asserts that real copy survives while React
warnings, router internals, DOM event dumps and Tailwind class strings do not.

```bash
npm run test:scrape      # 12 assertions, no network, ~1s
npm run test:blueprint   # 36 assertions, no network, ~1s
```

`scripts/test-blueprint.ts` covers the two failure classes users actually
report. "The link isn't clickable": absolute URLs used as routes, nav items
pointing at pages that don't exist, missing home pages, duplicate routes,
dangling CTAs. And "it didn't do what I asked": capability keywords in an
instruction, negation handling so "remove the pricing page" isn't read as a
request for pricing, and insertion of a section the model left out.

The API suite's 86 assertions cover: landing page render, auth gating, per-field validation,
signup/login/logout, account-enumeration resistance, SSRF rejection, URL
normalisation, cross-user isolation (404 on someone else's project), operation
ordering (409 for build-before-analyse), live analyse/build/refine, that
"remove the pricing page and add a dashboard" **actually** removes pricing from
the tiers *and* the nav *and* the pages while adding a dashboard page,
persistence and version counting, malformed JSON, non-UUID ids, and cascading
delete.

It also asserts the properties this product lives or dies on: that pages differ
from one another structurally, that at least five distinct section types get
used, that **every** navigation link resolves to a real page before and after an
edit, that a scoped instruction doesn't rebuild untouched pages, and that a
generated chat section returns a real answer when you talk to it.

---

## Deployment

Live at **https://anvil-ai-chi.vercel.app**, running on Vercel with a Supabase
Postgres in `ap-south-1`. `/api/health` reports both process and database
status.

To deploy your own:

1. Push the repo to GitHub.
2. Import it in Vercel (framework is auto-detected as Next.js).
3. Provision a Postgres database — Vercel's Neon integration, Supabase, or
   anything that speaks Postgres — and copy its **pooled** connection string.
4. Set `DATABASE_URL`, `AUTH_SECRET` and `GEMINI_API_KEY` in Project Settings →
   Environment Variables, for Production and Preview.
5. Run migrations against the production database once:
   ```bash
   DATABASE_URL="<production-url>" npm run db:migrate
   ```
6. Deploy.

Notes:

- `ssl: "require"` is switched on automatically for any non-localhost
  `DATABASE_URL`; localhost stays plaintext.
- Use a **pooled** connection string. Serverless functions open connections per
  invocation and a direct connection will exhaust the database's limit.
- Prepared statements are disabled automatically for any non-localhost
  `DATABASE_URL`, because a transaction-mode pooler (Supabase port 6543,
  PgBouncer) hands each statement to a different backend connection and a
  prepared statement is never there when it is reused.
- The AI routes declare `maxDuration = 120`; a build call takes 10–20s and would
  otherwise hit the default function timeout.

---

## Known limitations

- **Single page only.** Anvil analyses the exact URL given. A marketing site
  that keeps its real substance on `/product` or `/pricing` gets a thinner
  teardown — the `confidence` field is there to say so honestly.
- **Client-rendered sites are recovered, but unordered.** Copy mined from a
  JavaScript bundle arrives in bundler order, not document order, so the model
  cannot tell a hero headline from footer microcopy by position alone. It also
  sees copy for routes other than the one requested, since a SPA ships every
  page in one bundle. Content behind a network request — a CMS, an API — is
  still invisible, as is a site rendered by a cross-origin bundle.
- **In-memory rate limiting.** The sliding window lives in process memory, so it
  resets on deploy and is per-instance. Fine for one region; needs Redis to be
  correct across replicas.
- **No streaming.** Analyse takes ~10s and a build ~25s behind a loading state.
  Streaming partial JSON would feel faster but complicates schema validation.
- **Prototypes are prototypes.** Dashboard charts, form submissions and stats
  are plausible generated data, not live data. The chat is genuinely live; the
  numbers around it are not.
- **Constraints are guidance, not guarantees.** Array bounds are stripped from
  the schema sent to Gemini (it can't afford them) and restated in prose, so
  section counts land in the intended range most of the time rather than
  always.
- **Blueprint history is stored but not browsable.** Every version is in the
  database and the transcript shows which version each turn produced, but there
  is no version-picker UI yet.
- **Auth is email + password only.** No OAuth, no password reset, no email
  verification.
- **Refinement cost grows with the blueprint.** Each turn sends the full current
  blueprint and receives a full one back.
