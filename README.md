# Anvil

**Turn any website into a product blueprint.**

**Live:** https://anvil-ai-chi.vercel.app · **Health:** https://anvil-ai-chi.vercel.app/api/health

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
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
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
5. **Build my product** — turns the teardown into a full product blueprint.
6. **Refine by chat** — "make the design more premium", "add a dashboard",
   "remove the pricing page". Each instruction rewrites the whole blueprint and
   saves a new immutable version.
7. **Live preview** — the concept rendered as an actual landing page, painted in
   the colours the model chose.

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

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16 (App Router, RSC) | One deploy unit for UI + API; server components read the db directly with no client round-trip |
| Language | TypeScript (strict) | The AI boundary is the riskiest part of the app; types plus Zod make it safe |
| UI | React 19, Tailwind CSS v4 | Design tokens live in `globals.css` via `@theme` |
| Icons | lucide-react | |
| Database | PostgreSQL | JSONB for model output, real FKs and cascades for everything else |
| ORM | Drizzle | Typed SQL without a query-builder abstraction to fight; migrations are plain `.sql` |
| Auth | Custom — bcryptjs + jose | No third-party account needed to run or grade this; the whole flow is ~120 readable lines |
| Validation | Zod v4 | One schema serves runtime validation, TS types **and** the model's JSON schema |
| LLM | Google Gemini | Native `responseJsonSchema` structured output |
| Scraping | cheerio | |
| Hosting | Vercel + hosted Postgres | |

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
- **Three roles, three temperatures.** Analysis is extraction → `0.25`.
  Concepting benefits from range → `0.8`. Refinement must leave untouched fields
  byte-identical → `0.3`.
- **Resilience.** Transient HTTP failures retry with exponential backoff; a
  schema violation gets exactly one more attempt; then the fallback model takes
  over. `finishReason: MAX_TOKENS` and safety blocks produce specific,
  actionable messages rather than "something went wrong".
- **Refinement returns the whole blueprint, not a patch.** A diff format would
  need its own parser and would let the model half-apply a change. Returning the
  full object plus a `changeSummary` makes consistency the model's job, and
  "every untouched field must come back byte-identical" is an instruction it
  follows well at low temperature.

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
npm run test:scrape   # 12 assertions, no network, ~1s
```

The API suite's 64 assertions cover: landing page render, auth gating, per-field validation,
signup/login/logout, account-enumeration resistance, SSRF rejection, URL
normalisation, cross-user isolation (404 on someone else's project), operation
ordering (409 for build-before-analyse), live analyse/build/refine, that
"remove the pricing page and add a dashboard" **actually** removes pricing from
the tiers *and* the nav *and* the pages while adding a dashboard page,
persistence and version counting, malformed JSON, non-UUID ids, and cascading
delete.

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
- **No streaming.** Analyse and build block for 5–20 seconds behind a loading
  state. Streaming partial JSON would feel faster but complicates schema
  validation.
- **Blueprint history is stored but not browsable.** Every version is in the
  database and the transcript shows which version each turn produced, but there
  is no version-picker UI yet.
- **Auth is email + password only.** No OAuth, no password reset, no email
  verification.
- **Refinement cost grows with the blueprint.** Each turn sends the full current
  blueprint and receives a full one back.
