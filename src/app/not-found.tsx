import Link from "next/link";

import { Logo } from "@/components/ui/logo";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="relative flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 grid-backdrop [mask-image:radial-gradient(ellipse_50%_45%_at_50%_40%,black,transparent)]"
      />
      <div className="relative">
        <Link href="/" aria-label="Anvil home" className="inline-block">
          <Logo />
        </Link>
        <p className="mt-10 font-mono text-[13px] text-ember-400">404</p>
        <h1 className="mt-2 text-[28px] font-semibold tracking-tight text-mist-50">
          Nothing here
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-[14px] leading-relaxed text-mist-400">
          That page doesn&apos;t exist — or it&apos;s a project on someone
          else&apos;s account.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-2.5">
          <ButtonLink href="/dashboard">Go to dashboard</ButtonLink>
          <ButtonLink href="/" variant="secondary">
            Back to the landing page
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
