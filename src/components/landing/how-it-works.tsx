const steps = [
  {
    number: "01",
    title: "Point it at a website",
    body: "A URL, a sentence on what you want to build, and who it's for. That's the whole input.",
    detail: "https://competitor.com + “A modern SaaS version for small businesses”",
  },
  {
    number: "02",
    title: "Read the teardown",
    body: "What the product does, who it serves, the core problem, its business model, where it falls short, and the MVP that would beat it.",
    detail: "Grounded in the page's own copy, with a confidence rating when signal is thin",
  },
  {
    number: "03",
    title: "Build the concept",
    body: "One click turns the analysis into a named product with features, navigation, page structure, a UI direction and pricing.",
    detail: "Rendered as a live landing-page preview in the concept's own colours",
  },
  {
    number: "04",
    title: "Talk it into shape",
    body: "Refine in plain English until it's right. Every version is saved; reopen the project any time.",
    detail: "“Make it enterprise-ready and add SSO to the roadmap”",
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="relative border-y border-ink-800/70 bg-ink-900/40 py-20 sm:py-28"
    >
      <div className="container-page">
        <div className="max-w-2xl">
          <p className="text-[12.5px] font-medium uppercase tracking-[0.18em] text-ember-400">
            How it works
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.02em] sm:text-[2.6rem] sm:leading-tight">
            Four steps, about a minute
          </h2>
        </div>

        <ol className="mt-12 grid gap-4 lg:grid-cols-4">
          {steps.map((step) => (
            <li
              key={step.number}
              className="card-surface relative flex flex-col p-5"
            >
              <span className="font-mono text-[13px] text-ember-400">
                {step.number}
              </span>
              <h3 className="mt-3 text-[15px] font-semibold text-mist-50">
                {step.title}
              </h3>
              <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-mist-400">
                {step.body}
              </p>
              <p className="mt-4 rounded-lg border border-ink-800 bg-ink-950/60 px-3 py-2 font-mono text-[11.5px] leading-relaxed text-mist-500">
                {step.detail}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
