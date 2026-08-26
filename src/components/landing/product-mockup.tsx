import { Check, Globe, MessageSquare, Wand2 } from "lucide-react";

/**
 * A static, hand-built replica of the real project workspace.
 *
 * It is intentionally not a screenshot: it stays crisp at any width, works in
 * the page's own type scale, and can't go stale when the app's chrome changes.
 */
export function ProductMockup() {
  return (
    <div className="relative mx-auto max-w-5xl">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-10 -bottom-10 top-10 rounded-[2rem] bg-gradient-to-b from-ember-500/12 to-iris-500/10 blur-3xl"
      />

      <div className="relative overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]">
        {/* Window chrome */}
        <div className="flex items-center gap-3 border-b border-ink-800 bg-ink-850 px-4 py-3">
          <div className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-ink-600" />
            <span className="size-2.5 rounded-full bg-ink-600" />
            <span className="size-2.5 rounded-full bg-ink-600" />
          </div>
          <div className="mx-auto flex items-center gap-2 rounded-md bg-ink-900 px-3 py-1 text-[11px] text-mist-500">
            <Globe className="size-3" />
            anvil.app/dashboard/projects/linear-for-field-teams
          </div>
        </div>

        <div className="grid gap-px bg-ink-800 md:grid-cols-[1.15fr_1fr]">
          {/* Left: analysis */}
          <div className="space-y-4 bg-ink-900 p-5">
            <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-mist-500">
              <span className="size-1.5 rounded-full bg-emerald-400" />
              Analysis complete
            </div>

            <div className="space-y-1">
              <p className="text-[15px] font-semibold text-mist-50">
                Field service scheduling for SMB contractors
              </p>
              <p className="text-[13px] leading-relaxed text-mist-400">
                A dispatch and work-order tool sold to plumbing and HVAC shops.
                Strong scheduling, thin reporting, no customer-facing portal.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {[
                ["Target users", "Owner-operators, 5–50 techs"],
                ["Business model", "Per-seat SaaS, $39/seat"],
                ["Core problem", "Double-booked technicians"],
                ["Biggest gap", "No self-serve booking"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-lg border border-ink-800 bg-ink-850 p-2.5"
                >
                  <p className="text-[10px] uppercase tracking-[0.1em] text-mist-500">
                    {label}
                  </p>
                  <p className="mt-1 text-[12.5px] leading-snug text-mist-200">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-2 rounded-lg border border-ink-800 bg-ink-850 p-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-mist-500">
                Proposed MVP
              </p>
              {[
                "Customer self-booking portal",
                "Live technician map + ETA texts",
                "Invoice-on-completion with Stripe",
              ].map((item) => (
                <p
                  key={item}
                  className="flex items-start gap-2 text-[12.5px] text-mist-200"
                >
                  <Check className="mt-0.5 size-3.5 shrink-0 text-ember-400" />
                  {item}
                </p>
              ))}
            </div>
          </div>

          {/* Right: blueprint + chat */}
          <div className="flex flex-col gap-4 bg-ink-900 p-5">
            <div className="rounded-xl border border-ink-800 bg-gradient-to-b from-ink-850 to-ink-900 p-4">
              <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-mist-500">
                <Wand2 className="size-3.5 text-ember-400" />
                Blueprint · v3
              </div>
              <p className="mt-3 text-[19px] font-semibold tracking-tight text-mist-50">
                Dispatchly
              </p>
              <p className="text-[13px] text-mist-400">
                Scheduling your customers can see.
              </p>

              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {["Home", "Product", "Pricing", "Dashboard", "Docs"].map(
                  (item) => (
                    <span
                      key={item}
                      className="rounded-md border border-ink-700 bg-ink-850 px-2 py-0.5 text-[11px] text-mist-400"
                    >
                      {item}
                    </span>
                  ),
                )}
              </div>

              <div className="mt-3.5 flex items-center gap-2">
                {["#0f172a", "#f97316", "#e2e8f0"].map((color) => (
                  <span
                    key={color}
                    className="size-5 rounded-md border border-white/10"
                    style={{ backgroundColor: color }}
                  />
                ))}
                <span className="text-[11px] text-mist-500">
                  Premium · high contrast
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-2.5 rounded-xl border border-ink-800 bg-ink-850 p-3.5">
              <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-mist-500">
                <MessageSquare className="size-3.5" />
                Refine
              </div>
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-ember-500/15 px-3 py-2 text-[12.5px] text-ember-300">
                Add a dashboard and make it feel more premium.
              </p>
              <p className="w-fit max-w-[90%] rounded-2xl rounded-bl-sm bg-ink-800 px-3 py-2 text-[12.5px] leading-relaxed text-mist-200">
                Added a Dashboard page with live jobs, tech utilisation and
                revenue widgets, and shifted the palette to a darker, higher
                contrast direction.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
