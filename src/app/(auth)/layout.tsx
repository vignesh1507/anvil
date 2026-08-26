import Link from "next/link";

import { Logo } from "@/components/ui/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="relative flex flex-1 flex-col">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 grid-backdrop [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,black,transparent)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 size-[34rem] -translate-x-1/2 rounded-full bg-ember-500/10 blur-[130px]"
      />

      <div className="relative flex flex-1 flex-col items-center justify-center px-6 py-14">
        <Link href="/" aria-label="Anvil home">
          <Logo />
        </Link>
        <div className="mt-8 w-full max-w-sm animate-rise">{children}</div>
      </div>
    </main>
  );
}
