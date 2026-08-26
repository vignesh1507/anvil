"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Globe, Layers, Trash2 } from "lucide-react";

import { apiFetch } from "@/lib/api-client";
import type { ProjectSummary } from "@/lib/projects";

const statusStyles: Record<string, string> = {
  draft: "border-ink-600 bg-ink-800 text-mist-400",
  analyzed: "border-iris-500/30 bg-iris-500/10 text-iris-400",
  built: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
};

const statusLabels: Record<string, string> = {
  draft: "Not analyzed",
  analyzed: "Analyzed",
  built: "Concept ready",
};

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function ProjectCard({ project }: { project: ProjectSummary }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function remove() {
    setDeleting(true);
    try {
      await apiFetch(`/api/projects/${project.id}`, { method: "DELETE" });
      router.refresh();
    } catch {
      setDeleting(false);
      setConfirming(false);
    }
  }

  let host = project.websiteUrl;
  try {
    host = new URL(project.websiteUrl).hostname.replace(/^www\./, "");
  } catch {
    // Leave the raw string; it was validated at creation time anyway.
  }

  return (
    <div className="group relative card-surface p-5 transition-colors hover:border-ink-600">
      <Link
        href={`/dashboard/projects/${project.id}`}
        className="absolute inset-0 rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-400"
        aria-label={`Open ${project.name}`}
      />

      <div className="flex items-start justify-between gap-3">
        <span
          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
            statusStyles[project.status] ?? statusStyles.draft
          }`}
        >
          {statusLabels[project.status] ?? project.status}
        </span>

        <div className="relative z-10 flex items-center gap-1">
          {confirming ? (
            <>
              <button
                type="button"
                onClick={remove}
                disabled={deleting}
                className="rounded-md border border-red-500/30 bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-50"
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={deleting}
                className="rounded-md px-2 py-1 text-[11px] text-mist-400 hover:text-mist-50"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              title="Delete project"
              className="grid size-7 place-items-center rounded-md text-mist-500 opacity-0 transition-all hover:bg-ink-800 hover:text-red-400 focus-visible:opacity-100 group-hover:opacity-100"
            >
              <Trash2 className="size-3.5" />
              <span className="sr-only">Delete {project.name}</span>
            </button>
          )}
        </div>
      </div>

      <h3 className="mt-3 text-[15px] font-semibold text-mist-50">
        {project.name}
      </h3>
      <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-mist-400">
        {project.description}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-mist-500">
        <span className="inline-flex items-center gap-1.5">
          <Globe className="size-3.5" />
          {host}
        </span>
        {project.blueprintVersions > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <Layers className="size-3.5" />
            v{project.blueprintVersions}
          </span>
        ) : null}
        <span className="ml-auto">{relativeTime(project.updatedAt)}</span>
      </div>
    </div>
  );
}
