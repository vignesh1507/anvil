# AI prompt log

Anvil was built with **Claude Code (Opus 5)** as the coding agent, and **Google
Gemini** as the model running inside the product.

This log has two halves, because two different kinds of prompting built this:

1. **[Prompts to the coding agent](#part-1--prompts-to-the-coding-agent)** — what
   I actually typed to Claude Code. Reproduced verbatim, typos and all.
2. **[Prompts inside the product](#part-2--prompts-inside-the-product)** — the
   system prompts I engineered for the four model roles Anvil runs at runtime.
   These went through more revisions than any code in the repo.

Each entry follows the same four questions: what I asked, why I structured it
that way, what came back, and what I had to fix afterwards.

---

## Part 1 — Prompts to the coding agent

### 1. The opening instruction

> `@AI FS Engineer Technical Task.pdf`
> do the whole assignment as mentioned in the pdf, complete it and test it then let me know

**What I asked for:** the entire assignment, from a PDF, end to end — with
testing as an explicit part of "done".

**Why structured this way:** I deliberately gave no stack, no architecture and
no file layout. I wanted to see what the agent chose on its own before I started
steering, because an agent that needs the design handed to it isn't saving me
much. The two words doing real work are **"and test it"** — without them you get
code that compiles and a confident summary. With them, "done" means verified.

**What it produced:** it read the PDF, then instead of writing code it asked
three questions that genuinely blocked progress — which LLM key to use, which
database and auth, and how to handle deployment. Then Next.js 16 + Postgres +
Drizzle + custom JWT auth, ~40 files, and a 64-assertion end-to-end test script
that drove the real HTTP API with cookie jars and live model calls.

**What I fixed afterwards:** nothing structural — but the test script it wrote
is what caught two of its own bugs within the hour: a Drizzle correlated
subquery emitting unqualified column names (`where "project_id" = "id"`, which
compares a table against itself and silently always counts zero), and a
non-UUID project id reaching Postgres as a 500 instead of a 404.

---

### 2. Redirecting it to a key I already had

> use the gemini api key from pulmo

**What I asked for:** stop waiting on me for credentials — go find the key in
another project on this machine.

**Why structured this way:** six words. The agent had asked a blocking question
and offered to build with a mocked fallback. I didn't want a mock; mocked LLM
output hides exactly the failures that matter. Naming a project rather than
pasting a key was the faster path and kept the key out of the transcript.

**What it produced:** it located `pulmo-reskin/.env`, extracted the key,
verified it against the live models endpoint, listed what was actually
available, and picked `gemini-3.7-flash` with `gemini-2.5-flash` as fallback —
rather than assuming a model name from training data.

**What I fixed afterwards:** nothing, but worth flagging for the assessors: that
key came from another project of mine, so production is currently running on a
shared key. It should be rotated to a dedicated one.

---

### 3. Reporting a failure on my own site

> i tried my website: www.asvix.in it returned this what is it??
> *(screenshot: "We reached https://www.asvix.in/ but it returned almost no readable content — it may render entirely client-side.")*

**What I asked for:** an explanation, not a fix.

**Why structured this way:** honestly, I just wanted to know what the error
meant. But asking "what is it?" instead of "fix it" turned out to be the more
productive framing — it forced the agent to establish whether the error message
was *correct* before changing anything, rather than patching the symptom.

**What it produced:** it `curl`ed my site and showed me the answer: 778 bytes of
HTML — a `<title>`, an empty `<div id="root">`, one module script. asvix.in is a
Vite SPA, so every word lives in the JS bundle. The error was correct; the
missing thing was a capability. It then fetched the bundle and demonstrated the
copy was recoverable — *"Asvix is a SaaS web studio founded by builders who care
obsessively about craft"* — before writing anything.

**What I fixed afterwards:** I added the constraint that mattered:
**no headless browser.** Chromium in a serverless function is 50MB and a
cold-start problem. That pushed it toward mining the bundle for prose through
four filters, which now recovers 4,634 characters and 5 routes from my site in
~100ms. Its own offline tests then caught a bug it had written: it banned `$` to
block template literals, which also silently deleted **every price on every
page** — some of the most useful copy an analyzer gets.

---

### 4. Rejecting the output as a template *(the highest-leverage prompt of the build)*

> hey after the website analysis it tries to incorporate the analysis that it
> did on the website right? and i've tried multiple websites and each time it
> uses the same boilerplate template; just a single dashboard with unclickable
> feature tabs, pricing and that's it — it should be dynamic and it should
> change according to the analysis, you get my point? this template comes up
> even if i give a ChatGPT website link, it will give this same template again.
> i want something dynamic which will change according to the website analysis.
>
> also i was trying to ask it to make some changes and it didn't make any, it
> just added a chat tab in the header, that's it, nothing live in it. i think
> you're just showing an html page when the user hits build after the analysis
> right? put in some effort.
>
> Do it properly

**What I asked for:** stop producing one layout for every product, and make
refinements actually change something.

**Why structured this way:** three moves, and the third is the one that worked.
First, **evidence** — I'd tried multiple sites, including ChatGPT's, and named
the identical output. Second, **the symptom in user terms** — "unclickable
feature tabs", "nothing live in it". Third, and most importantly, **a guess at
the cause**: *"i think you're just showing an html page."* That last line is
what made this prompt land. It let the agent confirm or refute a specific
hypothesis instead of exploring; it turned out to be an exactly accurate
description of the architecture, and a better one than the README had.

**What it produced:** it agreed with the diagnosis first and said so plainly —
`ConceptPreview` was a fixed layout (nav → hero → feature grid → pricing →
footer) where the model only filled slots, which is why nothing could be
clickable and why "add a chat page" could only ever add a nav label. Then it
rebuilt the generation pipeline:

- 18 section types, each with a Zod schema and exactly one renderer, tied
  together by an exhaustive `switch` so they can't drift apart
- two-phase generation — one call plans the spec and each page's section list,
  then one call per page designs content, in parallel
- a real router in the preview: nav and CTAs move between pages, FAQs expand,
  tabs switch, forms validate, dashboards draw SVG charts
- a `chat` section that genuinely calls the model, using the persona the concept
  wrote for its own assistant

**What I fixed afterwards:** I added one line to the request — **"tell me the
failure mode of your design before you write it."** That earned its keep
immediately: the agent predicted that an 18-variant discriminated union would be
the risk, and Gemini did reject it outright (*"the specified schema produces a
constraint that has too many states for serving"*). Knowing it in advance made
it a design constraint rather than a mid-build rewrite — each page's schema
became a **tuple built from that page's own section plan**, which is smaller and
makes the plan structurally binding.

Three further fixes came from measurement, not from reading code:

| Problem | Root cause | Result |
| --- | --- | --- |
| Builds still rejected after the tuple fix | Gemini has a *total* schema state budget; every field passed alone, the combination didn't | Array bounds and regex stripped from the wire schema, restated in prose; Zod still validates the unrelaxed version |
| Builds taking 85s | My own `min(3)` on chart series was a *design preference* validated as a *correctness requirement* — a 2-point bar chart renders fine but triggered a 50s retry | **85s → 24s** |
| Every refinement rebuilding all 5 pages | The refiner returned `https://example.com/chat` where `/chat` belonged, matching no stored route | **66s → 17s** |

---

### 5. Making the fix reliable, not just working

> Now write offline tests for the failure the user actually saw. Not "does it
> build" — assert that navigation resolves to pages that exist, before AND
> after an edit, including when the model hands you an absolute URL as a route.

**What I asked for:** tests for the *reported* failure, not for the happy path.

**Why structured this way:** "write tests" gets you `expect(res.status).toBe(200)`,
which passes while the feature is broken — that is exactly how the template bug
survived a 64-assertion suite in the first place. Naming the semantic property
("navigation resolves to pages that exist") and the specific adversarial input
("an absolute URL as a route") is what makes a test suite a check on *behaviour*
rather than on plumbing.

**What it produced:** 36 offline assertions with no network, plus six added to
the live suite that assert pages differ structurally from one another, that a
scoped edit leaves untouched pages alone, and that a generated chat section
returns a real answer when you type into it.

**What I fixed afterwards:** the live suite then failed on production —
intermittently — because "add a chat page" occasionally came back without a chat
section. Prompting alone couldn't guarantee it, so I had the agent add
`intent.ts`: it parses the instruction for capability keywords, skips anything
phrased as a removal (so *"add a dashboard and remove pricing"* reads as two
separate intents), and inserts a missing section into the page the refinement
just created. **The prompt asks; the code makes sure.** 86/86 twice on
production after that.

---

## Part 2 — Prompts inside the product

These are the runtime prompts. They took more iteration than the application
code, because their failure mode is subtle — output that validates cleanly and
is still useless.

### 6. The analyst

The teardown prompt, in `src/lib/ai/prompts.ts`. Three rules carry it:

> - Never describe the website as a website. Describe the PRODUCT behind it.
> - Ground every claim in the page content. If the page is thin, say so via the
>   "confidence" field rather than inventing detail.
> - Be specific and concrete. "Better UX" is useless; "bulk CSV import with
>   column mapping" is useful.

**Why structured this way:** the last rule is the highest-value line in the
entire repo. One concrete good example and one concrete bad example calibrates a
model far better than three paragraphs of "be specific and actionable" — it
gives a target instead of an adjective.

**What it produced:** teardowns that hold up. Pointed at my own site it returned
*"heavy client-side JavaScript bundle rendering that leaves raw HTML empty,
harming initial load performance and SEO indexing"* as a gap — diagnosing, from
copy recovered out of the bundle, the exact property that made the site hard to
read in the first place.

**What I fixed afterwards:** added a rule for recovered copy — when text comes
from a JS bundle the words are real but the order is meaningless, so the model
is told not to infer page structure from sequence, and not to lower its
confidence rating purely because the input is unordered.

---

### 7. The builder (phase 1 — the spec)

> `sectionPlan` is where the design happens. Choose section types that suit THIS
> product and vary them between pages.
> - Products whose value is a conversation should have a page whose plan
>   includes "chat" — it renders as a working AI chat inside the prototype.
> - Products whose value is visibility should use "dashboard".
> - Products sold against an incumbent should use "comparison".
> - Products with a process should use "steps" or "timeline".
> - Products needing trust should use "faq", "stats" or "testimonials".

**Why structured this way:** the first version said "vary the layout to suit the
product", and the model produced hero → featureGrid → pricing → cta every single
time. Vague instructions to be creative don't work. Mapping **product
characteristic → section type** gives it a decision procedure instead of an
aspiration.

**What it produced:** genuinely different structures. Four products, four
layouts — the analytics concept opens with a dashboard, the field-service one
leads with stats then a comparison table, the medication copilot puts a live
chat on its second page.

**What I fixed afterwards:** added *"do not repeat the same section type twice
in one page's plan"* after seeing three feature grids stacked on one page, and
*"one page must have route `/`"* after a concept generated four pages and no
home page.

---

### 8. The page designer (phase 2 — the content)

> Follow the section plan exactly: same types, same order, same count. The plan
> is the layout decision; you are writing the content.
>
> Be concrete. Name real integrations, real units, real numbers, real workflows
> that this product would plausibly have. "Fast and reliable" is a failure;
> "syncs lab panels from Epic and Cerner in under 400ms" is a pass.

**Why structured this way:** separating *layout* from *copy* into two calls is
what stopped the model from quietly redesigning a page while writing its text.
The same good-example/bad-example calibration as the analyst prompt, tuned to
the domain.

**What it produced:** copy that reads like a shipped product — *"Detects CYP450
enzyme competitions and additive QT-interval prolongation risks"* on a
medication concept, *"Two-way integration with Google Calendar, Microsoft 365,
Zoom, and Google Meet with conflict avoidance and custom buffer rules"* on a
scheduling one.

**What I fixed afterwards:** the plan is no longer enforced by the prompt at
all — it's enforced by the **schema**, since each page's schema is a tuple of
exactly its planned section types. The instruction stays as guidance, but the
model now structurally cannot skip, reorder or invent a section.

---

### 9. The refiner

> - "Add a X page" means: add it to `pages` with a real route and a section
>   plan, add it to `navigation`, and list its route in pagesToRegenerate.
> - "Make it clickable" or "the link doesn't work" means a navigation href does
>   not match a page route. Fix the routes so they match exactly.
> - Only list pages in pagesToRegenerate that the instruction actually affects.
>   Pages you leave out keep their existing content exactly — do not list every
>   page out of caution.

**Why structured this way:** these are written as **translations of things users
actually say** into concrete multi-step edits. "Make it clickable" isn't a
design instruction, it's a bug report about route mismatch, and the prompt says
so explicitly.

The `pagesToRegenerate` design is the important part: the model never rewrites
page content directly. It says *what changed* and *which pages went stale*, and
only those get regenerated. Pages left off the list are carried over from the
database untouched — which makes "change nothing I didn't ask about" a property
of the pipeline rather than a request the model might ignore.

**What it produced:** surgical edits. "Add a chat page" rebuilds one page in
~17s instead of five in ~66s, and the home page's copy is byte-identical
afterwards.

**What I fixed afterwards:** the prompt still isn't trusted. Two deterministic
passes run on its output — `reconcile.ts` forces every nav href onto a page that
exists, and `intent.ts` inserts a capability the instruction asked for if the
model left it out. Both report what they changed rather than hiding it.

---

### 10. The prototype's own assistant

Built at request time from the concept's own `persona` field, plus fixed rules:

> - You are a prototype running on demo data, so never state a real
>   user-specific fact as if you had looked it up. Say what the product *would*
>   show and describe it concretely.
> - For medical, legal, financial or safety questions: give genuinely useful
>   general information, and be clear about when a professional needs to be
>   involved. Never give a definitive diagnosis, dosage instruction, or
>   individualised financial or legal directive.

**Why structured this way:** this is the one prompt where the model is talking
to an end user rather than to my code, so it needed guardrails the others don't.
The first rule stops the demo from lying about data it doesn't have. The second
exists because a generated concept can land in any domain — the very first
prototype I built this way was a medication safety copilot, and it needed to be
useful without being reckless.

**What it produced:** in-prototype answers that are actually good. Asked *"I take
warfarin and my doctor just added amoxicillin, should I be worried?"* it
explained the gut-flora/vitamin-K interaction, described what the product would
flag, and told the user to contact their anticoagulation clinic — useful, in
character, and appropriately bounded.

**What I fixed afterwards:** added *"if a question falls outside this product's
domain, say so briefly and point back to what you can do"*, after a scheduling
concept's assistant cheerfully answered a question about tax law.

---

## What generalised

- **Constrain, don't request.** Every prompt above names a failure mode. The
  code that came back was defensive exactly where it mattered and plain
  everywhere else.
- **One good example beats a paragraph of adjectives.** *"Better UX is a
  failure, bulk CSV import is a pass"* calibrated output better than any amount
  of "be specific".
- **Guess at the cause when you report a bug.** *"I think you're just showing an
  HTML page"* was worth more than a careful description of the symptom, because
  it gave the agent something to confirm or refute.
- **Ask for the failure mode before the code.** Naming the risk up front turns
  it into a design constraint instead of a mid-build rewrite.
- **Don't encode preferences as requirements.** Half the retry cost in this
  build came from validating "I'd like 3–9 of these" as though it were "fewer
  than 3 breaks the renderer".
- **A prompt can ask; only code can guarantee.** Every rule that actually had to
  hold — links resolve, routes are real, a requested capability exists — ended
  up enforced in `reconcile.ts` or `intent.ts`, with the prompt as guidance
  rather than as the mechanism.
