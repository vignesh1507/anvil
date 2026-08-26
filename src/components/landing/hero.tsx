import { ArrowRight, Sparkles } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";
import { ProductMockup } from "@/components/landing/product-mockup";

export function Hero({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="relative overflow-hidden">
      {/* Ambient light behind the fold */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 grid-backdrop [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 size-[46rem] -translate-x-1/2 rounded-full bg-ember-500/12 blur-[140px] animate-pulse-slow"
      />

      <div className="container-page relative pt-20 pb-16 sm:pt-28 sm:pb-24">
        <div className="mx-auto max-w-3xl text-center animate-rise">
          <span className="inline-flex items-center gap-2 rounded-full border border-ink-700 bg-ink-900/70 px-3.5 py-1.5 text-[12.5px] text-mist-400">
            <Sparkles className="size-3.5 text-ember-400" />
            Website in, product blueprint out
          </span>

          <h1 className="mt-7 text-balance text-[2.6rem] leading-[1.05] font-semibold tracking-[-0.03em] sm:text-6xl">
            <span className="text-gradient">Turn any website</span>
            <br />
            into a product you can build.
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-pretty text-[17px] leading-relaxed text-mist-400">
            Paste a URL and one sentence about what you want. Anvil reads the
            site, tears down the product behind it, and hands you a complete
            concept — features, pages, navigation, UI direction, pricing — that
            you reshape just by talking to it.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <ButtonLink href={signedIn ? "/dashboard" : "/signup"} size="lg">
              {signedIn ? "Open your dashboard" : "Build your first concept"}
              <ArrowRight className="size-4" />
            </ButtonLink>
            <ButtonLink href="#how-it-works" variant="secondary" size="lg">
              See how it works
            </ButtonLink>
          </div>

          <p className="mt-4 text-[12.5px] text-mist-500">
            Free to start · No credit card · First concept in under a minute
          </p>
        </div>

        <div className="mt-16 sm:mt-20">
          <ProductMockup />
        </div>
      </div>
    </section>
  );
}
