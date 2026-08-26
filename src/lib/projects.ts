import "server-only";

import { and, asc, desc, eq, sql } from "drizzle-orm";

import { db, schema } from "@/lib/db";
import { notFound } from "@/lib/http";
import { blueprintSchema, type Analysis, type Blueprint } from "@/lib/ai/schemas";
import type { SiteExtract } from "@/lib/scrape/fetch-site";

export type ProjectSummary = {
  id: string;
  name: string;
  websiteUrl: string;
  description: string;
  targetCustomer: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  hasAnalysis: boolean;
  blueprintVersions: number;
};

export type ProjectDetail = ProjectSummary & {
  analysis: Analysis | null;
  extract: SiteExtract | null;
  analysisModel: string | null;
  blueprint: Blueprint | null;
  blueprintVersion: number | null;
  /**
   * True when a stored concept predates the current section format. The
   * renderer would crash on it, so it is withheld and the UI offers a rebuild
   * instead — the alternative is an error page on a project the user still
   * has in their list.
   */
  blueprintOutdated: boolean;
  messages: Array<{
    id: string;
    role: "user" | "assistant";
    content: string;
    blueprintVersion: number | null;
    createdAt: string;
  }>;
};

export async function listProjects(userId: string): Promise<ProjectSummary[]> {
  // Counted with joins rather than correlated subqueries: drizzle emits
  // unqualified column names inside a raw subquery, which silently resolves
  // the outer `projects.id` against the inner table and always counts zero.
  const rows = await db
    .select({
      project: schema.projects,
      analysisCount: sql<number>`count(distinct ${schema.analyses.id})::int`,
      blueprintCount: sql<number>`count(distinct ${schema.blueprints.id})::int`,
    })
    .from(schema.projects)
    .leftJoin(
      schema.analyses,
      eq(schema.analyses.projectId, schema.projects.id),
    )
    .leftJoin(
      schema.blueprints,
      eq(schema.blueprints.projectId, schema.projects.id),
    )
    .where(eq(schema.projects.userId, userId))
    .groupBy(schema.projects.id)
    .orderBy(desc(schema.projects.updatedAt));

  return rows.map(({ project, analysisCount, blueprintCount }) => ({
    id: project.id,
    name: project.name,
    websiteUrl: project.websiteUrl,
    description: project.description,
    targetCustomer: project.targetCustomer,
    status: project.status,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
    hasAnalysis: analysisCount > 0,
    blueprintVersions: blueprintCount,
  }));
}

/** Postgres rejects a malformed uuid with a 22P02 error, which would surface
 * as a 500. A project id that isn't a uuid simply cannot exist, so treat it
 * the same as any other unknown id. */
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Loads a project, enforcing ownership. Throws 404 for someone else's id. */
export async function getOwnedProject(projectId: string, userId: string) {
  if (!UUID_RE.test(projectId)) throw notFound("That project");

  const [project] = await db
    .select()
    .from(schema.projects)
    .where(
      and(eq(schema.projects.id, projectId), eq(schema.projects.userId, userId)),
    )
    .limit(1);

  if (!project) throw notFound("That project");
  return project;
}

export async function getProjectDetail(
  projectId: string,
  userId: string,
): Promise<ProjectDetail> {
  const project = await getOwnedProject(projectId, userId);

  const [latestAnalysis] = await db
    .select()
    .from(schema.analyses)
    .where(eq(schema.analyses.projectId, projectId))
    .orderBy(desc(schema.analyses.createdAt))
    .limit(1);

  const [latestBlueprint] = await db
    .select()
    .from(schema.blueprints)
    .where(eq(schema.blueprints.projectId, projectId))
    .orderBy(desc(schema.blueprints.version))
    .limit(1);

  const messageRows = await db
    .select()
    .from(schema.messages)
    .where(eq(schema.messages.projectId, projectId))
    .orderBy(asc(schema.messages.createdAt));

  const [{ count: blueprintVersions }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.blueprints)
    .where(eq(schema.blueprints.projectId, projectId));

  // Stored concepts are JSONB written by an earlier version of the schema, so
  // they are validated on the way out rather than trusted.
  const parsedBlueprint = latestBlueprint
    ? blueprintSchema.safeParse(latestBlueprint.spec)
    : null;
  const blueprintOutdated = Boolean(latestBlueprint) && !parsedBlueprint?.success;

  if (blueprintOutdated) {
    console.info(
      `[anvil] project ${project.id} has a pre-section-format blueprint; offering rebuild`,
    );
  }

  return {
    id: project.id,
    name: project.name,
    websiteUrl: project.websiteUrl,
    description: project.description,
    targetCustomer: project.targetCustomer,
    status: project.status,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
    hasAnalysis: Boolean(latestAnalysis),
    blueprintVersions,
    analysis: latestAnalysis?.result ?? null,
    extract: latestAnalysis?.extract ?? null,
    analysisModel: latestAnalysis?.model ?? null,
    blueprint: parsedBlueprint?.success ? parsedBlueprint.data : null,
    blueprintVersion: parsedBlueprint?.success ? latestBlueprint.version : null,
    blueprintOutdated,
    messages: messageRows.map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content,
      blueprintVersion: message.blueprintVersion,
      createdAt: message.createdAt.toISOString(),
    })),
  };
}

export async function touchProject(projectId: string, status?: string) {
  await db
    .update(schema.projects)
    .set({ updatedAt: new Date(), ...(status ? { status } : {}) })
    .where(eq(schema.projects.id, projectId));
}

export async function nextBlueprintVersion(projectId: string): Promise<number> {
  const [row] = await db
    .select({ max: sql<number | null>`max(${schema.blueprints.version})` })
    .from(schema.blueprints)
    .where(eq(schema.blueprints.projectId, projectId));
  return (row?.max ?? 0) + 1;
}
