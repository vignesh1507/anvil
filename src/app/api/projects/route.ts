import { db, schema } from "@/lib/db";
import { requireSession } from "@/lib/auth/guard";
import { handleApiError, ok, readJson } from "@/lib/http";
import { listProjects } from "@/lib/projects";
import { normalizeUrl } from "@/lib/scrape/fetch-site";
import { createProjectSchema } from "@/lib/validation";

export async function GET() {
  try {
    const session = await requireSession();
    return ok({ projects: await listProjects(session.userId) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const input = createProjectSchema.parse(await readJson(request));

    // Normalise here so the stored URL is always fetchable and an obviously
    // broken URL fails before we create a project the user has to clean up.
    const websiteUrl = normalizeUrl(input.websiteUrl).toString();

    const [project] = await db
      .insert(schema.projects)
      .values({
        userId: session.userId,
        name: input.name,
        websiteUrl,
        description: input.description,
        targetCustomer: input.targetCustomer,
      })
      .returning();

    return ok({ project: { ...project, createdAt: project.createdAt.toISOString() } }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
