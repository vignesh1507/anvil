import type { Blueprint } from "@/lib/ai/schemas";

/**
 * Renders the generated concept as an actual landing page, painted in the
 * colours the model chose.
 *
 * All colour comes from inline styles rather than Tailwind classes, because
 * the palette is data — it changes on every refinement turn.
 */
export function ConceptPreview({ blueprint }: { blueprint: Blueprint }) {
  const { uiDirection: ui, hero, features, navigation, pricing } = blueprint;
  const isDark = ui.theme === "dark";

  const muted = isDark ? "rgba(255,255,255,0.66)" : "rgba(0,0,0,0.62)";
  const hairline = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)";
  const panel = isDark ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.035)";
  const onPrimary = isDark ? "#0a0a0a" : "#ffffff";

  return (
    <div
      className="overflow-hidden rounded-xl border border-ink-700"
      style={{ backgroundColor: ui.backgroundColor, color: ui.textColor }}
    >
      {/* Nav */}
      <div
        className="flex flex-wrap items-center gap-3 px-6 py-4"
        style={{ borderBottom: `1px solid ${hairline}` }}
      >
        <span className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
          <span
            className="size-5 rounded-md"
            style={{
              background: `linear-gradient(135deg, ${ui.primaryColor}, ${ui.accentColor})`,
            }}
          />
          {blueprint.productName}
        </span>
        <nav className="ml-4 hidden flex-wrap gap-4 text-[12.5px] sm:flex" style={{ color: muted }}>
          {navigation.map((item) => (
            <span key={item.href}>{item.label}</span>
          ))}
        </nav>
        <span
          className="ml-auto rounded-full px-3.5 py-1.5 text-[12px] font-semibold"
          style={{ backgroundColor: ui.primaryColor, color: onPrimary }}
        >
          {hero.primaryCta}
        </span>
      </div>

      {/* Hero */}
      <div className="px-6 py-12 text-center sm:px-10 sm:py-16">
        {hero.eyebrow ? (
          <span
            className="inline-block rounded-full px-3 py-1 text-[11px] font-medium uppercase tracking-[0.12em]"
            style={{ backgroundColor: panel, color: ui.accentColor }}
          >
            {hero.eyebrow}
          </span>
        ) : null}
        <h1 className="mx-auto mt-4 max-w-2xl text-balance text-[30px] font-semibold leading-[1.12] tracking-[-0.025em] sm:text-[40px]">
          {hero.headline}
        </h1>
        <p
          className="mx-auto mt-4 max-w-xl text-pretty text-[15px] leading-relaxed"
          style={{ color: muted }}
        >
          {hero.subheadline}
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
          <span
            className="rounded-full px-5 py-2.5 text-[13px] font-semibold"
            style={{ backgroundColor: ui.primaryColor, color: onPrimary }}
          >
            {hero.primaryCta}
          </span>
          {hero.secondaryCta ? (
            <span
              className="rounded-full px-5 py-2.5 text-[13px] font-medium"
              style={{ border: `1px solid ${hairline}`, color: ui.textColor }}
            >
              {hero.secondaryCta}
            </span>
          ) : null}
        </div>
      </div>

      {/* Features */}
      <div className="px-6 pb-12 sm:px-10">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.name}
              className="rounded-xl p-4"
              style={{ backgroundColor: panel, border: `1px solid ${hairline}` }}
            >
              <span className="text-[18px]" aria-hidden="true">
                {feature.icon}
              </span>
              <h3 className="mt-2 text-[14px] font-semibold">{feature.name}</h3>
              <p
                className="mt-1.5 text-[12.5px] leading-relaxed"
                style={{ color: muted }}
              >
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Pricing — omitted entirely when the concept has none */}
      {pricing.length > 0 ? (
        <div
          className="px-6 py-12 sm:px-10"
          style={{ borderTop: `1px solid ${hairline}` }}
        >
          <h2 className="text-center text-[22px] font-semibold tracking-tight">
            Pricing
          </h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pricing.map((tier) => (
              <div
                key={tier.tier}
                className="rounded-xl p-5"
                style={{
                  backgroundColor: tier.featured ? panel : "transparent",
                  border: `1px solid ${tier.featured ? ui.accentColor : hairline}`,
                }}
              >
                <p className="text-[13px] font-semibold">{tier.tier}</p>
                <p className="mt-2 text-[26px] font-semibold tracking-tight">
                  {tier.price}
                  <span className="text-[12px] font-normal" style={{ color: muted }}>
                    {tier.cadence}
                  </span>
                </p>
                <p className="mt-1.5 text-[12.5px]" style={{ color: muted }}>
                  {tier.blurb}
                </p>
                <ul className="mt-4 space-y-1.5 text-[12.5px]">
                  {tier.highlights.map((highlight) => (
                    <li key={highlight} className="flex gap-2">
                      <span style={{ color: ui.accentColor }}>✓</span>
                      {highlight}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Footer */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-6 py-6 text-[12px] sm:px-10"
        style={{ borderTop: `1px solid ${hairline}`, color: muted }}
      >
        <span>© {new Date().getFullYear()} {blueprint.productName}</span>
        <span>{blueprint.tagline}</span>
      </div>
    </div>
  );
}
