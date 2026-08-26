"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Loader2, Plus } from "lucide-react";

import { apiFetch, ApiError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { ErrorAlert } from "@/components/ui/alert";
import { Field, Input, Textarea } from "@/components/ui/field";

export function NewProjectForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setFieldErrors({});

    const form = new FormData(event.currentTarget);

    try {
      const { project } = await apiFetch<{ project: { id: string } }>(
        "/api/projects",
        {
          method: "POST",
          json: {
            name: form.get("name"),
            websiteUrl: form.get("websiteUrl"),
            description: form.get("description"),
            targetCustomer: form.get("targetCustomer") ?? "",
          },
        },
      );
      // Go straight into the workspace — creating a project is never the goal.
      router.push(`/dashboard/projects/${project.id}`);
    } catch (caught) {
      if (caught instanceof ApiError && Array.isArray(caught.details)) {
        setFieldErrors(
          Object.fromEntries(
            (caught.details as Array<{ field: string; message: string }>).map(
              (detail) => [detail.field, detail.message],
            ),
          ),
        );
      }
      setError(
        caught instanceof ApiError ? caught.message : "Couldn't create that project.",
      );
      setPending(false);
    }
  }

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)}>
        <Plus className="size-4" />
        New project
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="card-surface w-full space-y-4 p-5 animate-rise"
    >
      <div>
        <h2 className="text-[15px] font-semibold text-mist-50">New project</h2>
        <p className="mt-0.5 text-[13px] text-mist-400">
          A website to learn from, and a sentence about what you want instead.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Project name" error={fieldErrors.name}>
          <Input name="name" placeholder="Field service, rebuilt" required />
        </Field>
        <Field label="Website URL" error={fieldErrors.websiteUrl}>
          <Input
            name="websiteUrl"
            placeholder="stripe.com"
            inputMode="url"
            required
          />
        </Field>
      </div>

      <Field
        label="What do you want to build?"
        hint="The more specific, the better"
        error={fieldErrors.description}
      >
        <Textarea
          name="description"
          rows={3}
          placeholder="A modern SaaS version of this for small businesses, with self-serve onboarding and usage-based pricing."
          required
        />
      </Field>

      <Field label="Target customer" hint="Optional" error={fieldErrors.targetCustomer}>
        <Input
          name="targetCustomer"
          placeholder="Independent contractors with 5–50 employees"
        />
      </Field>

      <ErrorAlert message={error} />

      <div className="flex items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          {pending ? "Creating…" : "Create project"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => setOpen(false)}
          disabled={pending}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
