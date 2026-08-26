import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FolderOpen } from "lucide-react";

import { getSession } from "@/lib/auth/session";
import { listProjects } from "@/lib/projects";
import { NewProjectForm } from "@/components/dashboard/new-project-form";
import { ProjectCard } from "@/components/dashboard/project-card";

export const metadata: Metadata = { title: "Dashboard" };

// Project state changes on nearly every interaction, so never serve it stale.
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const projects = await listProjects(session.userId);
  const firstName = session.name.split(/\s+/)[0];

  return (
    <div className="mx-auto w-full max-w-[104rem] px-5 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-mist-50">
            {projects.length ? `Welcome back, ${firstName}` : `Let's build something, ${firstName}`}
          </h1>
          <p className="mt-1 text-[14px] text-mist-400">
            {projects.length
              ? `${projects.length} project${projects.length === 1 ? "" : "s"} in your workspace.`
              : "Start by pointing Anvil at a website you want to learn from."}
          </p>
        </div>
        <NewProjectForm />
      </div>

      {projects.length === 0 ? (
        <div className="mt-8 flex flex-col items-center justify-center rounded-card border border-dashed border-ink-700 bg-ink-900/40 px-6 py-20 text-center">
          <span className="grid size-12 place-items-center rounded-xl border border-ink-700 bg-ink-850 text-mist-500">
            <FolderOpen className="size-5" />
          </span>
          <h2 className="mt-4 text-[16px] font-semibold text-mist-50">
            No projects yet
          </h2>
          <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-mist-400">
            Create one with a competitor&apos;s URL and a sentence about what
            you&apos;d build instead. Anvil handles the rest.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </div>
  );
}
