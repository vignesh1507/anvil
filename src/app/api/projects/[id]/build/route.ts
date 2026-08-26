import { desc, eq } from "drizzle-orm";

import { db, schema } from "@/lib/db";
import { requireSession } from "@/lib/auth/guard";
import { buildProduct } from "@/lib/ai/operations";
import { AppError, handleApiError, ok } from "@/lib/http";
import {
  getOwnedProject,
  nextBlueprintVersion,
  touchProject,
} from "@/lib/projects";
import { rateLimit } from "@/lib/rate-limit";

type Params = { params: Promise<{ id: string }> };

export const maxDuration = 120;

export async function POST(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const project = await getOwnedProject(id, session.userId);

    if (!rateLimit(`build:${session.userId}`, 20, 60 * 60_000).allowed) {
      throw new AppError(
        "You've hit the hourly build limit. Try again shortly.",
        429,
        "rate_limited",
      );
    }

    const [latestAnalysis] = await db
      .select()
      .from(schema.analyses)
      .where(eq(schema.analyses.projectId, project.id))
      .orderBy(desc(schema.analyses.createdAt))
      .limit(1);

    if (!latestAnalysis) {
      throw new AppError(
        "Analyze the website before building a product.",
        409,
        "analysis_missing",
      );
    }

    const { blueprint, model, repairs, failedPages } = await buildProduct(
      { userId: session.userId, projectId: project.id },
      {
        analysis: latestAnalysis.result,
        description: project.description,
        targetCustomer: project.targetCustomer,
        websiteUrl: project.websiteUrl,
      },
    );

    if (repairs.length > 0) {
      console.info("[anvil] blueprint repairs:", repairs);
    }

    const version = await nextBlueprintVersion(project.id);

    await db.insert(schema.blueprints).values({
      projectId: project.id,
      version,
      spec: blueprint,
      changeSummary:
        version === 1 ? "Initial product concept." : "Rebuilt from the analysis.",
      model,
    });

    await touchProject(project.id, "built");

    return ok({ blueprint, version, model, repairs, failedPages });
  } catch (error) {
    return handleApiError(error);
  }
}
