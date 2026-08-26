import {
  Braces,
  GitBranch,
  Layers,
  MessagesSquare,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";

const features = [
  {
    icon: ScanSearch,
    title: "Real teardowns, not summaries",
    body: "Anvil fetches the page, strips the markup and reads the actual copy, navigation, CTAs and pricing signals — then judges the product against what a modern competitor would ship.",
  },
  {
    icon: Layers,
    title: "A concept you could hand a team",
    body: "Product name, positioning, feature set, navigation, page-by-page structure with sections, UI direction with real colours, pricing tiers and a phased roadmap.",
  },
  {
    icon: MessagesSquare,
    title: "Shape it by talking",
    body: '"Make it more premium." "Add a dashboard." "Drop pricing." Every instruction rewrites the concept and keeps navigation, pages and features consistent with each other.',
  },
  {
    icon: GitBranch,
    title: "Every version kept",
    body: "Each refinement is stored as an immutable version, so you can see exactly how the concept evolved and roll back to any earlier take.",
  },
  {
    icon: Braces,
    title: "Structured output, always",
    body: "Every model call is schema-constrained and validated before it is stored, so the UI never has to defend itself against a hallucinated shape.",
  },
  {
    icon: ShieldCheck,
    title: "Yours alone",
    body: "Projects are scoped to your account at the query level, sessions are httpOnly JWTs, and outbound fetches are guarded against internal network targets.",
  },
];

export function Features() {
  return (
    <section id="features" className="relative py-20 sm:py-28">
      <div className="container-page">
        <div className="max-w-2xl">
          <p className="text-[12.5px] font-medium uppercase tracking-[0.18em] text-ember-400">
            What you get
          </p>
          <h2 className="mt-3 text-balance text-3xl font-semibold tracking-[-0.02em] sm:text-[2.6rem] sm:leading-tight">
            The part between &ldquo;good idea&rdquo; and &ldquo;open the editor&rdquo;
          </h2>
          <p className="mt-4 text-[16px] leading-relaxed text-mist-400">
            Most tools jump straight to code. Anvil does the thinking first, and
            gives you something specific enough to actually build from.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, body }) => (
            <article
              key={title}
              className="group card-surface p-5 transition-colors duration-200 hover:border-ink-600"
            >
              <span className="grid size-9 place-items-center rounded-lg border border-ink-700 bg-ink-850 text-ember-400 transition-colors group-hover:border-ember-500/40 group-hover:text-ember-300">
                <Icon className="size-4.5" />
              </span>
              <h3 className="mt-4 text-[15px] font-semibold text-mist-50">
                {title}
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-mist-400">
                {body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
