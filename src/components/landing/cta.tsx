import { ArrowRight } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";

export function CallToAction({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="relative py-20 sm:py-28">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-[1.75rem] border border-ink-700 bg-ink-900 px-6 py-16 text-center sm:px-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid-backdrop [mask-image:radial-gradient(ellipse_60%_70%_at_50%_50%,black,transparent)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 left-1/2 size-[32rem] -translate-x-1/2 rounded-full bg-ember-500/15 blur-[120px]"
          />

          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-balance text-3xl font-semibold tracking-[-0.02em] sm:text-[2.5rem] sm:leading-tight">
              You have the idea. Get the blueprint.
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-mist-400">
              One URL, one sentence, one minute. Then start shaping it.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <ButtonLink href={signedIn ? "/dashboard" : "/signup"} size="lg">
                {signedIn ? "Open your dashboard" : "Create your free account"}
                <ArrowRight className="size-4" />
              </ButtonLink>
              <ButtonLink href="/login" variant="secondary" size="lg">
                I already have an account
              </ButtonLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
