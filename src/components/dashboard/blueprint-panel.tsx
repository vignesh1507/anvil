import type { Blueprint } from "@/lib/ai/schemas";
import { SECTION_LABELS } from "@/lib/ai/sections";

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

/** Section types that do something when clicked, worth calling out. */
const INTERACTIVE = new Set(["chat", "faq", "tabs", "form", "comparison", "dashboard"]);

export function BlueprintPanel({ blueprint }: { blueprint: Blueprint }) {
  const { uiDirection: ui } = blueprint;

  return (
    <div className="space-y-4">
      <section className="card-surface p-5">
        <h2 className="text-[22px] font-semibold tracking-tight text-mist-50">
          {blueprint.productName}
        </h2>
        <p className="mt-1 text-[15px] text-ember-400">{blueprint.tagline}</p>
        <p className="mt-3.5 text-[13.5px] leading-relaxed text-mist-200">
          {blueprint.description}
        </p>
        <p className="mt-3 border-l-2 border-ink-700 pl-3 text-[13px] leading-relaxed text-mist-400">
          {blueprint.positioning}
        </p>
      </section>

      <Section title="Features">
        <div className="grid gap-2.5 sm:grid-cols-2">
          {blueprint.features.map((feature) => (
            <div
              key={feature.name}
              className="rounded-lg border border-ink-800 bg-ink-850 p-3"
            >
              <p className="flex items-center gap-2 text-[13.5px] font-medium text-mist-50">
                <span aria-hidden="true">{feature.icon}</span>
                {feature.name}
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-mist-400">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Navigation">
        <div className="flex flex-wrap gap-1.5">
          {blueprint.navigation.map((item) => (
            <span
              key={item.href}
              className="rounded-md border border-ink-700 bg-ink-850 px-2.5 py-1 text-[12px] text-mist-200"
            >
              {item.label}
              <span className="ml-1.5 font-mono text-[10.5px] text-emerald-400">
                {item.href}
              </span>
            </span>
          ))}
        </div>
        <p className="mt-2.5 text-[11.5px] text-mist-500">
          Every link resolves to a page below — checked after generation, not
          assumed.
        </p>
      </Section>

      <Section title={`Pages (${blueprint.pages.length})`}>
        <div className="space-y-2.5">
          {blueprint.pages.map((page) => (
            <div
              key={page.route}
              className="rounded-lg border border-ink-800 bg-ink-850 p-3"
            >
              <div className="flex flex-wrap items-baseline gap-2">
                <p className="text-[13.5px] font-medium text-mist-50">{page.name}</p>
                <span className="font-mono text-[11px] text-emerald-400">
                  {page.route}
                </span>
                <span className="ml-auto font-mono text-[10.5px] text-mist-500">
                  {page.sections.length} sections
                </span>
              </div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-mist-400">
                {page.purpose}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {page.sections.map((section, index) => (
                  <span
                    key={`${page.route}-${index}`}
                    className={`rounded border px-1.5 py-0.5 text-[10.5px] ${
                      INTERACTIVE.has(section.type)
                        ? "border-ember-500/40 bg-ember-500/10 text-ember-300"
                        : "border-ink-700 text-mist-400"
                    }`}
                    title={
                      INTERACTIVE.has(section.type)
                        ? "Interactive in the live preview"
                        : undefined
                    }
                  >
                    {SECTION_LABELS[section.type]}
                  </span>
                ))}
                {page.sections.length === 0 ? (
                  <span className="text-[11px] text-red-400">
                    didn&apos;t generate
                  </span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="UI direction">
        <p className="text-[13.5px] font-medium text-mist-50">{ui.vibe}</p>
        <p className="mt-1 text-[12.5px] text-mist-400">{ui.typography}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[ui.theme, `${ui.radius} corners`, `${ui.density} spacing`].map((token) => (
            <span
              key={token}
              className="rounded border border-ink-700 px-1.5 py-0.5 text-[10.5px] text-mist-400"
            >
              {token}
            </span>
          ))}
        </div>

        <div className="mt-3.5 flex flex-wrap gap-2">
          {(
            [
              ["Primary", ui.primaryColor],
              ["Accent", ui.accentColor],
              ["Background", ui.backgroundColor],
              ["Surface", ui.surfaceColor],
              ["Text", ui.textColor],
            ] as const
          ).map(([label, color]) => (
            <div
              key={label}
              className="flex items-center gap-2 rounded-lg border border-ink-800 bg-ink-850 px-2.5 py-1.5"
            >
              <span
                className="size-5 rounded border border-white/10"
                style={{ backgroundColor: color }}
              />
              <span className="text-[11.5px] text-mist-400">
                {label}
                <span className="ml-1.5 font-mono text-[10.5px] text-mist-500">
                  {color}
                </span>
              </span>
            </div>
          ))}
        </div>

        <ul className="mt-3.5 space-y-1.5">
          {ui.principles.map((principle) => (
            <li key={principle} className="flex gap-2.5 text-[13px] text-mist-200">
              <span className="mt-[7px] size-1 shrink-0 rounded-full bg-ember-400" />
              {principle}
            </li>
          ))}
        </ul>
      </Section>

      <div className="grid gap-4 md:grid-cols-2">
        <Section title="Suggested stack">
          <div className="flex flex-wrap gap-1.5">
            {blueprint.techStack.map((item) => (
              <span
                key={item}
                className="rounded-md border border-ink-700 bg-ink-850 px-2 py-1 font-mono text-[11px] text-mist-300"
              >
                {item}
              </span>
            ))}
          </div>
        </Section>

        <Section title="Roadmap">
          <div className="space-y-3">
            {blueprint.roadmap.map((phase) => (
              <div key={phase.phase}>
                <p className="text-[13px] font-medium text-mist-50">
                  {phase.phase}
                  <span className="ml-2 font-normal text-mist-500">{phase.goal}</span>
                </p>
                <ul className="mt-1.5 space-y-1">
                  {phase.items.map((item) => (
                    <li key={item} className="flex gap-2 text-[12.5px] text-mist-400">
                      <span className="mt-[7px] size-1 shrink-0 rounded-full bg-ink-500" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
}
