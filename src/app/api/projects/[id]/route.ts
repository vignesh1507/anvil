import { eq } from "drizzle-orm";

import { db, schema } from "@/lib/db";
import { requireSession } from "@/lib/auth/guard";
import { handleApiError, ok } from "@/lib/http";
import { getOwnedProject, getProjectDetail } from "@/lib/projects";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    return ok({ project: await getProjectDetail(id, session.userId) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await getOwnedProject(id, session.userId);
    // Analyses, blueprints and messages go with it via ON DELETE CASCADE.
    await db.delete(schema.projects).where(eq(schema.projects.id, id));
    return ok({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
