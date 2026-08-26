"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";

import { Logo } from "@/components/ui/logo";

export function AppHeader({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <header className="sticky top-0 z-40 border-b border-ink-800 bg-ink-950/85 backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-[104rem] items-center justify-between gap-4 px-5">
        <Link href="/dashboard" aria-label="Anvil dashboard">
          <Logo />
        </Link>

        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-[13px] font-medium leading-tight text-mist-50">
              {name}
            </p>
            <p className="text-[11.5px] leading-tight text-mist-500">{email}</p>
          </div>
          <span className="grid size-8 place-items-center rounded-full border border-ink-700 bg-ink-850 text-[12px] font-semibold text-mist-200">
            {initials || "?"}
          </span>
          <button
            type="button"
            onClick={logout}
            disabled={pending}
            title="Log out"
            className="grid size-8 place-items-center rounded-lg text-mist-400 transition-colors hover:bg-ink-800 hover:text-mist-50 disabled:opacity-50"
          >
            <LogOut className="size-4" />
            <span className="sr-only">Log out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
