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
