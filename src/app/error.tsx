"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // The digest is the only handle on the server-side stack, which is
    // deliberately not sent to the browser.
    console.error("[anvil] render error:", error.digest ?? error.message);
  }, [error]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <Logo />
      <h1 className="mt-10 text-[26px] font-semibold tracking-tight text-mist-50">
        Something broke on our side
      </h1>
      <p className="mx-auto mt-2 max-w-sm text-[14px] leading-relaxed text-mist-400">
        Your projects are safe. Try again — if it keeps happening, the reference
        below will help us find it.
      </p>
      {error.digest ? (
        <p className="mt-3 font-mono text-[11.5px] text-mist-500">
          {error.digest}
        </p>
      ) : null}
      <div className="mt-7 flex flex-wrap justify-center gap-2.5">
        <Button onClick={reset}>
          <RotateCcw className="size-4" />
          Try again
        </Button>
        <ButtonLink href="/dashboard" variant="secondary">
          Back to dashboard
        </ButtonLink>
      </div>
    </main>
  );
}
