import { asc, desc, eq } from "drizzle-orm";

import { db, schema } from "@/lib/db";
import { requireSession } from "@/lib/auth/guard";
import { refineProduct } from "@/lib/ai/operations";
import { AppError, handleApiError, ok, readJson } from "@/lib/http";
import {
  getOwnedProject,
  nextBlueprintVersion,
  touchProject,
} from "@/lib/projects";
import { rateLimit } from "@/lib/rate-limit";
import { chatSchema } from "@/lib/validation";

type Params = { params: Promise<{ id: string }> };

export const maxDuration = 120;

/** How much conversation the refiner sees. Enough for context, bounded cost. */
const HISTORY_TURNS = 12;

export async function POST(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const project = await getOwnedProject(id, session.userId);
    const { instruction } = chatSchema.parse(await readJson(request));

    if (!rateLimit(`chat:${session.userId}`, 60, 60 * 60_000).allowed) {
      throw new AppError(
        "You've hit the hourly refinement limit. Try again shortly.",
        429,
        "rate_limited",
      );
    }

    const [current] = await db
      .select()
      .from(schema.blueprints)
      .where(eq(schema.blueprints.projectId, project.id))
      .orderBy(desc(schema.blueprints.version))
      .limit(1);

    if (!current) {
      throw new AppError(
        'Build the product concept first, then refine it here.',
        409,
        "blueprint_missing",
      );
    }

    const history = await db
      .select({
        role: schema.messages.role,
        content: schema.messages.content,
      })
      .from(schema.messages)
      .where(eq(schema.messages.projectId, project.id))
      .orderBy(asc(schema.messages.createdAt));

    const refinement = await refineProduct(
      { userId: session.userId, projectId: project.id },
      {
        blueprint: current.spec,
        history: history.slice(-HISTORY_TURNS),
        instruction,
      },
    );
    const model = refinement.model;

    if (refinement.repairs.length > 0) {
      console.info("[anvil] blueprint repairs:", refinement.repairs);
    }

    const version = await nextBlueprintVersion(project.id);

    // One transaction so a failure can't leave a message without its blueprint.
    await db.transaction(async (tx) => {
      await tx.insert(schema.blueprints).values({
        projectId: project.id,
        version,
        spec: refinement.blueprint,
        instruction,
        changeSummary: refinement.changeSummary,
        model,
      });
      await tx.insert(schema.messages).values([
        { projectId: project.id, role: "user", content: instruction },
        {
          projectId: project.id,
          role: "assistant",
          content: refinement.changeSummary,
          blueprintVersion: version,
        },
      ]);
    });

    await touchProject(project.id);

    return ok({
      blueprint: refinement.blueprint,
      changeSummary: refinement.changeSummary,
      version,
      model,
      regenerated: refinement.regenerated,
      repairs: refinement.repairs,
      failedPages: refinement.failedPages,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
