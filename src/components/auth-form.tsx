"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ErrorAlert } from "@/components/ui/alert";
import { Field, Input } from "@/components/ui/field";

type Mode = "login" | "signup";

const copy: Record<
  Mode,
  {
    title: string;
    subtitle: string;
    submit: string;
    endpoint: string;
    footer: { text: string; linkLabel: string; href: string };
  }
> = {
  login: {
    title: "Welcome back",
    subtitle: "Pick up where you left off.",
    submit: "Log in",
    endpoint: "/api/auth/login",
    footer: {
      text: "New here?",
      linkLabel: "Create an account",
      href: "/signup",
    },
  },
  signup: {
    title: "Create your account",
    subtitle: "Your first concept is about a minute away.",
    submit: "Create account",
    endpoint: "/api/auth/signup",
    footer: {
      text: "Already have an account?",
      linkLabel: "Log in",
      href: "/login",
    },
  },
};

export function AuthForm({ mode, next }: { mode: Mode; next?: string }) {
  const router = useRouter();
  const config = copy[mode];

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setFieldErrors({});

    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());

    try {
      const response = await fetch(config.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        // Field-level messages from Zod land under the input they belong to.
        if (Array.isArray(body.details)) {
          setFieldErrors(
            Object.fromEntries(
              body.details.map((detail: { field: string; message: string }) => [
                detail.field,
                detail.message,
              ]),
            ),
          );
        }
        setError(body.error ?? "Something went wrong. Try again.");
        return;
      }

      // Replace so the back button doesn't bounce the user into a dead form.
      router.replace(next && next.startsWith("/") ? next : "/dashboard");
      router.refresh();
    } catch {
      setError("Couldn't reach the server. Check your connection.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="card-surface p-6 sm:p-7">
      <h1 className="text-[22px] font-semibold tracking-tight text-mist-50">
        {config.title}
      </h1>
      <p className="mt-1 text-[13.5px] text-mist-400">{config.subtitle}</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        {mode === "signup" ? (
          <Field label="Name" error={fieldErrors.name}>
            <Input
              name="name"
              autoComplete="name"
              placeholder="Ada Lovelace"
              required
            />
          </Field>
        ) : null}

        <Field label="Email" error={fieldErrors.email}>
          <Input
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            required
          />
        </Field>

        <Field
          label="Password"
          hint={mode === "signup" ? "8+ characters" : undefined}
          error={fieldErrors.password}
        >
          <Input
            name="password"
            type="password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            placeholder="••••••••"
            required
          />
        </Field>

        <ErrorAlert message={error} />

        <Button type="submit" disabled={pending} className="w-full">
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          {pending ? "Just a moment…" : config.submit}
        </Button>
      </form>

      <p className="mt-5 text-center text-[13px] text-mist-400">
        {config.footer.text}{" "}
        <Link
          href={config.footer.href}
          className="font-medium text-ember-400 transition-colors hover:text-ember-300"
        >
          {config.footer.linkLabel}
        </Link>
      </p>
    </div>
  );
}
