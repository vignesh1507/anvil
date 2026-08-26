import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { getSession } from "@/lib/auth/session";
import { getProjectDetail } from "@/lib/projects";
import { AppError } from "@/lib/http";
import { ProjectWorkspace } from "@/components/dashboard/project-workspace";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/dashboard/projects/[id]">): Promise<Metadata> {
  const session = await getSession();
  if (!session) return { title: "Project" };
  try {
    const { id } = await params;
    const project = await getProjectDetail(id, session.userId);
    return { title: project.name };
  } catch {
    return { title: "Project" };
  }
}

export default async function ProjectPage({
  params,
}: PageProps<"/dashboard/projects/[id]">) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;

  // The fetch is kept out of the JSX return so a render-time error can't be
  // swallowed by this catch — only the data load is guarded here.
  let project;
  try {
    project = await getProjectDetail(id, session.userId);
  } catch (error) {
    // Ownership failures surface as 404 so ids can't be probed.
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }

  return <ProjectWorkspace project={project} />;
}
