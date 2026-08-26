import type { Analysis } from "@/lib/ai/schemas";

const impactStyles: Record<string, string> = {
  high: "border-ember-500/35 bg-ember-500/10 text-ember-300",
  medium: "border-iris-500/30 bg-iris-500/10 text-iris-400",
  low: "border-ink-600 bg-ink-800 text-mist-400",
};

const priorityStyles: Record<string, string> = {
  "must-have": "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  "should-have": "border-iris-500/30 bg-iris-500/10 text-iris-400",
  "nice-to-have": "border-ink-600 bg-ink-800 text-mist-400",
};

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card-surface p-5">
      <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-mist-500">
        {title}
      </h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li
          key={item}
          className="flex gap-2.5 text-[13.5px] leading-relaxed text-mist-200"
        >
          <span className="mt-[7px] size-1 shrink-0 rounded-full bg-ember-400" />
          {item}
        </li>
      ))}
    </ul>
  );
}

export function AnalysisPanel({ analysis }: { analysis: Analysis }) {
  return (
    <div className="space-y-4">
      <section className="card-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[19px] font-semibold tracking-tight text-mist-50">
              {analysis.productName}
            </h2>
            <p className="mt-1 text-[14px] text-mist-400">{analysis.oneLiner}</p>
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
              impactStyles[analysis.confidence] ?? impactStyles.low
            }`}
            title="How much signal the page content actually provided"
          >
            {analysis.confidence} confidence
          </span>
        </div>
        <p className="mt-4 text-[13.5px] leading-relaxed text-mist-200">
          {analysis.whatItDoes}
        </p>
        <p className="mt-3 border-l-2 border-ink-700 pl-3 text-[13px] leading-relaxed text-mist-400">
          {analysis.positioning}
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <Section title="Target users">
          <Bullets items={analysis.targetUsers} />
        </Section>

        <Section title="Core problem">
          <p className="text-[13.5px] leading-relaxed text-mist-200">
            {analysis.coreProblem}
          </p>
        </Section>
      </div>

      <Section title="Key features">
        <div className="grid gap-2.5 sm:grid-cols-2">
          {analysis.keyFeatures.map((feature) => (
            <div
              key={feature.name}
              className="rounded-lg border border-ink-800 bg-ink-850 p-3"
            >
              <p className="text-[13.5px] font-medium text-mist-50">
                {feature.name}
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-mist-400">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Business model">
        <p className="text-[13.5px] font-medium text-mist-50">
          {analysis.businessModel.type}
        </p>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-mist-200">
          {analysis.businessModel.summary}
        </p>
        {analysis.businessModel.pricingSignals.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {analysis.businessModel.pricingSignals.map((signal) => (
              <span
                key={signal}
                className="rounded-md border border-ink-700 bg-ink-850 px-2 py-1 font-mono text-[11px] text-mist-400"
              >
                {signal}
              </span>
            ))}
          </div>
        ) : null}
      </Section>

      <div className="grid gap-4 md:grid-cols-2">
        <Section title="Strengths">
          <Bullets items={analysis.strengths} />
        </Section>
        <Section title="Gaps">
          <Bullets items={analysis.gaps} />
        </Section>
      </div>

      <Section title="Suggested improvements">
        <div className="space-y-2.5">
          {analysis.suggestedImprovements.map((improvement) => (
            <div
              key={improvement.title}
              className="rounded-lg border border-ink-800 bg-ink-850 p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[13.5px] font-medium text-mist-50">
                  {improvement.title}
                </p>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${
                    impactStyles[improvement.impact]
                  }`}
                >
                  {improvement.impact} impact
                </span>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-mist-400">
                {improvement.rationale}
              </p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Proposed MVP features">
        <div className="space-y-2.5">
          {analysis.mvpFeatures.map((feature) => (
            <div
              key={feature.name}
              className="rounded-lg border border-ink-800 bg-ink-850 p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[13.5px] font-medium text-mist-50">
                  {feature.name}
                </p>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${
                    priorityStyles[feature.priority]
                  }`}
                >
                  {feature.priority}
                </span>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-mist-400">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
