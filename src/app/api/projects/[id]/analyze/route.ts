import { db, schema } from "@/lib/db";
import { requireSession } from "@/lib/auth/guard";
import { analyzeProduct } from "@/lib/ai/operations";
import { AppError, handleApiError, ok } from "@/lib/http";
import { getOwnedProject, touchProject } from "@/lib/projects";
import { rateLimit } from "@/lib/rate-limit";
import { fetchSite } from "@/lib/scrape/fetch-site";

type Params = { params: Promise<{ id: string }> };

/** Scraping plus a large model call — well past the default 15s budget. */
export const maxDuration = 120;

export async function POST(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const project = await getOwnedProject(id, session.userId);

    const limit = rateLimit(`analyze:${session.userId}`, 15, 60 * 60_000);
    if (!limit.allowed) {
      throw new AppError(
        "You've hit the hourly analysis limit. Try again shortly.",
        429,
        "rate_limited",
      );
    }

    const extract = await fetchSite(project.websiteUrl);

    // A JS-only shell gives the model nothing to work with; fail loudly rather
    // than returning a confidently wrong teardown of an empty page.
    if (extract.bodyText.length < 200 && extract.headings.length === 0) {
      throw new AppError(
        `We reached ${project.websiteUrl} but it returned almost no readable content — it may render entirely client-side. Try a different page on that site.`,
        422,
        "empty_page",
      );
    }

    const { data: analysis, model } = await analyzeProduct(
      { userId: session.userId, projectId: project.id },
      {
        extract,
        description: project.description,
        targetCustomer: project.targetCustomer,
      },
    );

    await db.insert(schema.analyses).values({
      projectId: project.id,
      sourceUrl: extract.finalUrl,
      extract,
      result: analysis,
      model,
    });

    await touchProject(project.id, "analyzed");

    return ok({ analysis, model, extract });
  } catch (error) {
    return handleApiError(error);
  }
}
