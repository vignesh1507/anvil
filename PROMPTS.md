# AI prompt log

Anvil was built with **Claude Code** (Opus 5) driving the implementation, and
**Gemini** as the runtime model inside the product.

Below are the prompts that did the most work, and — more usefully — *why* each
one worked. The pattern that runs through all of them: give the agent a
**contract and a constraint**, not a feature request. "Build a dashboard" gets
you a dashboard nobody wants. "Here is the schema, here is the failure mode I'm
afraid of, make it impossible" gets you code you can ship.

---

## 1. Turning the brief into an architecture, before any code

> Read the attached assignment PDF. Before writing anything, decide the stack
> and tell me the three decisions that would be expensive to reverse later.
> Constraints: I want it deployable to Vercel, no third-party account required
> to run it locally, and the LLM output must never reach the database
> unvalidated. Then check whether my machine already has Postgres and a usable
> API key rather than assuming.

**What it asked for:** architecture, not implementation, plus an explicit
environment audit.

**Why it worked:** naming the *expensive-to-reverse* decisions forces the agent
to separate them from the reversible ones and stop hedging on the rest. The
three that came back — Postgres + Drizzle over Supabase, custom JWT auth over a
hosted provider, and Zod-as-the-single-source-of-truth for the model contract —
shaped every file afterwards. The last sentence mattered as much as the first:
it turned up a running local Postgres and a Gemini key already on the machine,
which removed two blocking questions before they could block anything.

---

## 2. Schema first, everything else second

> Write `src/lib/ai/schemas.ts` first, before any UI or routes. These Zod
> schemas have to do three jobs at once: validate model output at runtime,
> supply the TypeScript types the UI renders from, and convert to the JSON
> schema we hand Gemini for structured output. Design them so that a blueprint
> which passes validation is guaranteed to render — colours must be real hex,
> a "light" theme must not come back with a black background, and the pricing
> array being empty must be a legal way to say "this product has no pricing
> page".

**Why it worked:** this is the highest-leverage prompt in the build. Everything
downstream — the database's JSONB columns, the preview renderer, the refinement
loop — is derived from that one file. Writing it first meant the UI never had to
ask "what if this field is missing?"

The specific failure cases in the last sentence are the important part. Asking
for "a schema for a product blueprint" gets you `z.object({ name: z.string() })`.
Naming the three ways the model could produce technically-valid-but-unrenderable
output gets you `.regex(/^#[0-9a-fA-F]{6}$/)`, a `theme` enum the system prompt
is written against, and an explicitly-documented empty array.

---

## 3. Making the model client fail well

> Write the Gemini client. Assume it will fail in production in four different
> ways: the API 429s, the model returns valid JSON in the wrong shape, it hits
> MAX_TOKENS mid-object, and safety filters block the response. Handle each one
> distinctly. A shape violation gets exactly one retry, not three — if the model
> misunderstood the schema, hammering it costs money and changes nothing. And
> every error message that can reach a user has to tell them what to *do*.

**Why it worked:** enumerating the failure modes is what produced four different
code paths instead of one `try { } catch { throw new Error("AI failed") }`.
The "one retry, not three" line is the kind of judgement an agent will not make
on its own — left alone it applies the same backoff to every error class.

The result: transient HTTP errors retry with exponential backoff, shape
violations retry once then fall through to the secondary model, `MAX_TOKENS`
produces *"the model ran out of output space — try a shorter instruction"*, and
a safety block says so instead of pretending to be a network error.

---

## 4. Prompting the product's own prompts

> Write the three system prompts — analyst, builder, refiner. Rules for all
> three: never let the model describe the *website*, only the product behind it;
> when the page gives thin signal it must lower the confidence rating rather
> than invent detail; and "better UX" is a failure, "bulk CSV import with column
> mapping" is a pass. For the refiner specifically: it returns the whole
> blueprint, not a patch, and every field the instruction didn't touch must come
> back byte-identical.

**Why it worked:** the "better UX vs bulk CSV import" contrast is doing almost
all the work here. One concrete good example and one concrete bad example beats
three paragraphs of "be specific and actionable" — it gives the model a
calibration target rather than an adjective.

The refiner constraint solved a real design question. A patch format needs its
own parser and lets the model half-apply a change; full-object return plus a
`changeSummary` makes internal consistency the model's responsibility, and at
temperature 0.3 it holds untouched fields stable.

---

## 5. Building the landing page against a taste bar, not a spec

> Build the landing page. The bar is: a founder scrolling past this should
> assume it's a funded startup, not a take-home. Dark, one committed accent
> colour, real copy about *this* product — no lorem, no "Feature One". For the
> product demo section, hand-build a replica of the actual workspace in HTML
> rather than embedding a screenshot: it stays crisp at any width, matches the
> page's type scale, and can't go stale.

**Why it worked:** "should look like a real startup" is a taste bar an agent can
actually aim at, where "make it polished" is not.

The mockup instruction is the interesting half. Left to itself the agent would
have reached for a placeholder image. Saying *why* to hand-build it — crispness,
type scale, staleness — meant the same reasoning carried into the rest of the
page without needing to be repeated.

---

## 6. Making the assessment's own example a test, not a demo

> Write an end-to-end test that drives the real HTTP API with cookie jars, no
> mocks, live model calls. Include the exact instruction from the assignment
> brief — "remove the pricing page" — and don't just assert the request
> succeeded. Assert that pricing is gone from the tiers array, gone from the
> navigation, and gone from the pages list, and that "add a dashboard" actually
> added a dashboard page. Also cover: another user gets 404 (not 403) for my
> project, building before analysing is 409, and a non-UUID id doesn't 500.

**Why it worked:** most generated tests assert `status === 200`, which passes
while the feature is broken. Naming the *semantic* assertions turned the test
suite into a check on prompt quality — if the refiner prompt regresses, the
pricing assertion fails, not some vague timeout.

The 404-not-403 detail is a security property that would never have been tested
if it hadn't been named: returning 403 confirms the resource exists and lets
someone enumerate project ids.

This suite is what caught the bug in prompt 7.

---

## 7. Debugging: describing the symptom, refusing to guess

> The dashboard says "Concept ready" but the version chip is missing, and
> `/api/projects` returns `hasAnalysis: false, blueprintVersions: 0` — while
> `psql` shows one analysis and two blueprints for that exact project id. Don't
> guess and don't patch the UI. Print the SQL Drizzle actually generates for
> that query and read it.

**Why it worked:** this is the prompt I'd point at if asked how I debug with an
AI agent. Three moves, all deliberate:

1. **Two observations that contradict each other** — the API says zero, the
   database says two — which localises the bug to the layer between them.
2. **An explicit ban on the tempting fix.** The obvious "fix" is to make the UI
   render the chip anyway. That hides a data bug behind a display change.
3. **A specific next action.** "Print the generated SQL" instead of "figure out
   why".

The generated SQL was:

```sql
select ..., (
  select count(*)::int from "analyses"
  where "project_id" = "id"        -- ← both unqualified
) from "projects"
```

Drizzle emits **unqualified** column names inside a raw `sql` subquery, so `"id"`
resolved to `analyses.id`, not `projects.id`. The correlated subquery was
comparing a table's own two columns and always counting zero — no error, no
warning, just a wrong number.

Fixed by replacing both subqueries with `LEFT JOIN + GROUP BY` and
`count(distinct …)`, where Drizzle qualifies every column. Then, in the same
turn: *"add assertions for this to the test suite so it can't come back"* — three
new checks on the list endpoint's aggregate fields.

---

## 8. Reviewing for the failure the agent wouldn't think of

> Before I ship: this app takes a user-supplied URL and fetches it server-side.
> Walk the request path from `POST /api/projects` to the outbound fetch and tell
> me what an attacker does with that. Then fix it.

**Why it worked:** asking "is this secure?" gets a checklist. Naming the exact
data flow — user-controlled input reaching a server-side fetch — gets SSRF,
which is the actual answer.

The fix blocks loopback, link-local and RFC1918 ranges plus non-HTTP schemes
before any request goes out, and there's a test asserting
`http://localhost:5432` is rejected at project creation, not at analysis time —
failing at the earliest point where the input is known to be bad.

---

## 9. Turning a user report into a capability, not a patch

> I pointed the app at my own site, asvix.in, and got "returned almost no
> readable content". Before you change anything, tell me whether that message is
> *correct*. If it is, the guard isn't the bug — the missing capability is.
> Find out where the content actually lives and whether it's reachable without a
> headless browser, because I'm not putting Chromium in a serverless function.

**Why it worked:** the instinct on a bug report is to fix the thing the user
saw. Asking "is the message correct?" first established that the guard was doing
exactly its job — `curl` returned 778 bytes of HTML: a `<title>`, an empty
`<div id="root">`, and one module script. The site is a Vite SPA and every word
of it lives in `/assets/index-CHRKxzdr.js`.

That reframed the work from "fix the error" to "recover copy from a JavaScript
bundle", and the constraint at the end ruled out the expensive answer before it
could be proposed. What came back instead: fetch the same-origin bundles and
mine them for string literals that read like prose.

The first pass recovered the real copy — *"Asvix is a SaaS web studio founded by
builders who care obsessively about craft"* — mixed with React warnings, DOM
event-name dumps and Tailwind class strings. The follow-up:

> Good, but half of these are framework noise. Write me the discriminator as
> filters in series, and describe each one in a sentence — if you can't say what
> a filter rejects, it's the wrong filter.

Forcing each filter to be *nameable* is what produced four orthogonal ones
(code markers, style markers, framework markers, prose ratio) instead of one
unmaintainable regex. Then:

> Now write offline tests for it. Serve a synthetic minified bundle from a local
> HTTP server so this never depends on someone's site staying up. Assert the
> copy survives *and* that each category of noise is gone.

Those tests immediately caught a bug I'd written myself: I had banned `$` to
block template-literal interpolation, which also silently deleted every price on
every page — some of the most useful copy the analyzer gets. The fix was to ban
`${` specifically. **Prose about pricing is exactly what a teardown needs, and
without a test asserting it, that loss would have been invisible.**

Two things worth noting about the result. It runs in ~100ms as one extra HTTP
request inside a normal serverless function. And on the very site that triggered
the report, the analysis came back listing *"heavy client-side JavaScript bundle
rendering that leaves raw HTML empty, harming initial load performance and SEO
indexing"* as a gap in the product — the model diagnosing, from the recovered
copy, the exact property that made the site hard to read in the first place.

---

## 10. Rejecting my own output when a user calls it a template

The sharpest feedback of the build, verbatim:

> after the website analysis it tries to incorporate the analysis right? i've
> tried multiple websites and each time it uses the same boilerplate template;
> just a single dashboard with unclickable feature tabs, pricing and that's it.
> i think you're just showing a html page when the user hits build.

They were right, and the last sentence was the actual diagnosis. The renderer
was a fixed layout — nav, hero, feature grid, pricing, footer — and the model
only filled the slots. So every product looked identical, nothing was clickable,
and "add a chat page" could only add a nav label because no page existed to
route to. The prompt I gave Claude Code:

> They're right and I want you to agree with the diagnosis before fixing
> anything. The renderer is a fixed layout and the model only fills slots.
> Redesign it so the MODEL decides the structure: which pages exist, which
> sections are on each page, and in what order. Then make "add a chat page"
> produce a page that actually exists, is actually linked, and actually answers
> when you type in it. And tell me the failure mode of your design before you
> write it.

**Why it worked:** "agree with the diagnosis before fixing anything" stopped the
default move of patching the symptom — the agent's first instinct was to add
more section variety to the existing template, which would have shipped the same
complaint back a day later.

"Tell me the failure mode before you write it" is the line that earned its
keep. The answer that came back was that an 18-variant discriminated union would
be the risk, and it was — Gemini rejected it outright with *"the specified
schema produces a constraint that has too many states for serving."* Knowing
that in advance turned it into a design constraint instead of a mid-build
rewrite: the schema for a page became a **tuple built from that page's own
section plan**, which is smaller *and* makes the plan structurally binding.

Three things this cost me, all found by measurement rather than reading code:

1. **Schema constraints are not free.** After the tuple fix, builds still failed.
   Bisecting each schema against the API showed every field was fine alone and
   the *combination* was rejected. The fix was to strip array bounds and regex
   patterns from the schema sent to Gemini and restate them in prose, while Zod
   kept validating the unrelaxed version. Nothing was loosened; the decoder just
   stopped guaranteeing what the validator already checked.

2. **My own minimums were the bug.** With bounds stripped, `panels[0].series`
   came back with two data points where Zod demanded three, and a 50-second
   retry cascade followed. But a bar chart with two points renders perfectly —
   that minimum was a *design preference* I had encoded as a *correctness
   requirement*. Separating the two (prose for preferences, hard bounds only for
   what breaks the renderer) took build time from **85s to 24s**.

3. **The 65-second refinement.** The refiner returned `pagesToRegenerate` as
   fully-qualified URLs, which matched none of the stored paths, so every page
   regenerated on every edit. Normalising routes at the boundary before diffing
   dropped it to **17s** and made "only rebuild what changed" real.

The follow-up prompt that locked it in:

> Now write offline tests for the failure the user actually saw. Not "does it
> build" — assert that navigation resolves to pages that exist, before AND after
> an edit, including when the model hands you an absolute URL as a route.

Twenty-three offline assertions, no network. Plus six in the live suite that
check pages differ structurally from each other, that a scoped edit leaves
untouched pages alone, and that a generated chat section returns a real answer
when you type into it.

---

## What generalised

- **Constrain, don't request.** Every prompt above names a failure mode. The
  code that came back was defensive in exactly the places that matter and plain
  everywhere else.
- **One good example beats a paragraph of adjectives.** "Better UX is a failure,
  bulk CSV import is a pass" calibrated the model's output better than any
  amount of "be specific".
- **Order matters more than volume.** Schemas before routes, routes before UI.
  Each layer became a contract the next one couldn't violate.
- **When debugging, ban the tempting fix.** "Don't patch the UI, print the SQL"
  is the difference between fixing a bug and hiding one.
- **Ask whether the error message is correct before fixing it.** A correct error
  usually means the bug is a missing capability, not a broken code path — and
  those are the changes actually worth making.
- **Make the agent name each rule it writes.** "If you can't say what a filter
  rejects, it's the wrong filter" turned one unmaintainable regex into four
  orthogonal, testable ones.
- **Ask for the failure mode before the code.** Naming the risk up front turns
  it into a design constraint instead of a mid-build rewrite.
- **Don't encode preferences as requirements.** Half my retry cost came from
  validating "I'd like 3-9 of these" as though it were "fewer than 3 breaks the
  renderer". Guidance belongs in prose; validation belongs on what actually
  breaks.
- **When a user says it looks generic, believe the diagnosis, not just the
  complaint.** "You're just showing an HTML page" was a more accurate
  description of my architecture than my own README was.
