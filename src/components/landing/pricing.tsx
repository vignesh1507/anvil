import { Check } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";

const tiers = [
  {
    name: "Starter",
    price: "$0",
    cadence: "forever",
    blurb: "Enough to prove the idea is worth building.",
    features: [
      "3 projects",
      "15 analyses per month",
      "Unlimited refinement turns",
      "Full version history",
    ],
    cta: "Start free",
    href: "/signup",
    featured: false,
  },
  {
    name: "Studio",
    price: "$29",
    cadence: "per month",
    blurb: "For people who pitch more than one idea a week.",
    features: [
      "Unlimited projects",
      "300 analyses per month",
      "Multi-page site crawling",
      "Export to Markdown, JSON and Figma tokens",
      "Priority model routing",
    ],
    cta: "Start free trial",
    href: "/signup",
    featured: true,
  },
  {
    name: "Agency",
    price: "$99",
    cadence: "per month",
    blurb: "Client work, with everyone in the same workspace.",
    features: [
      "Everything in Studio",
      "5 team seats included",
      "Shared workspace and comments",
      "White-labelled concept exports",
      "API access",
    ],
    cta: "Talk to us",
    href: "/signup",
    featured: false,
  },
];

export function Pricing() {
  return (
    <section id="pricing" className="relative py-20 sm:py-28">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[12.5px] font-medium uppercase tracking-[0.18em] text-ember-400">
            Pricing
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.02em] sm:text-[2.6rem] sm:leading-tight">
            Start free. Pay when it earns its keep.
          </h2>
          <p className="mt-4 text-[16px] text-mist-400">
            Sample pricing for this demo — the free tier is what actually runs.
          </p>
        </div>

        <div className="mt-12 grid items-start gap-4 lg:grid-cols-3">
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={
                tier.featured
                  ? "relative rounded-card border border-ember-500/40 bg-gradient-to-b from-ember-500/[0.07] to-ink-900/80 p-6 shadow-[0_30px_80px_-40px] shadow-ember-500/50"
                  : "card-surface p-6"
              }
            >
              {tier.featured ? (
                <span className="absolute -top-2.5 left-6 rounded-full bg-ember-500 px-2.5 py-0.5 text-[11px] font-semibold text-ink-950">
                  Most popular
                </span>
              ) : null}

              <h3 className="text-[15px] font-semibold text-mist-50">
                {tier.name}
              </h3>
              <p className="mt-1 text-[13px] text-mist-400">{tier.blurb}</p>

              <p className="mt-5 flex items-baseline gap-1.5">
                <span className="text-4xl font-semibold tracking-tight text-mist-50">
                  {tier.price}
                </span>
                <span className="text-[13px] text-mist-500">{tier.cadence}</span>
              </p>

              <ButtonLink
                href={tier.href}
                variant={tier.featured ? "primary" : "secondary"}
                className="mt-5 w-full"
              >
                {tier.cta}
              </ButtonLink>

              <ul className="mt-6 space-y-2.5">
                {tier.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2.5 text-[13.5px] text-mist-200"
                  >
                    <Check className="mt-0.5 size-4 shrink-0 text-ember-400" />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
