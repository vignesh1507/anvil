import { desc, eq } from "drizzle-orm";
import { z } from "zod";

import { db, schema } from "@/lib/db";
import { requireSession } from "@/lib/auth/guard";
import { generateStructured } from "@/lib/ai/gemini";
import { AppError, handleApiError, ok, readJson } from "@/lib/http";
import { getOwnedProject } from "@/lib/projects";
import { rateLimit } from "@/lib/rate-limit";

type Params = { params: Promise<{ id: string }> };

export const maxDuration = 60;

const requestSchema = z.object({
  /** Route of the page holding the chat section, so we find the right persona. */
  route: z.string().min(1),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(2000),
      }),
    )
    .min(1)
    .max(20),
});

const replySchema = z.object({
  reply: z
    .string()
    .trim()
    .min(1)
    .describe("Your answer, 2-5 sentences. Plain text, no markdown headings."),
});

/**
 * Runs the AI assistant that lives *inside* a generated prototype.
 *
 * This is what makes a "chat" section a working feature rather than a picture
 * of one: the persona the concept designed for its own assistant becomes the
 * system instruction here, so the chat answers as that product would.
 */
export async function POST(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const project = await getOwnedProject(id, session.userId);
    const input = requestSchema.parse(await readJson(request));

    if (!rateLimit(`preview-chat:${session.userId}`, 120, 60 * 60_000).allowed) {
      throw new AppError(
        "You've sent a lot of prototype messages this hour. Try again shortly.",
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
      throw new AppError("This concept has no pages yet.", 409, "blueprint_missing");
    }

    const blueprint = current.spec;
    const page = blueprint.pages.find((candidate) => candidate.route === input.route);
    const chatSection = page?.sections.find((section) => section.type === "chat");

    if (!chatSection || chatSection.type !== "chat") {
      throw new AppError(
        "That page has no chat section.",
        404,
        "chat_section_missing",
      );
    }

    const system = `You are ${chatSection.assistantName}, the assistant built into ${blueprint.productName}.

${blueprint.productName} is: ${blueprint.description}
Its positioning: ${blueprint.positioning}
Its capabilities: ${blueprint.features.map((feature) => `${feature.name} — ${feature.description}`).join("; ")}

Your persona and rules:
${chatSection.persona}

How to answer:
- Answer as this product's assistant, using its capabilities. Stay in character.
- Be specific and useful. 2-5 sentences unless more is genuinely needed.
- You are a prototype running on demo data, so never state a real user-specific fact as if you had looked it up. Say what the product *would* show and describe it concretely.
- For medical, legal, financial or safety questions: give genuinely useful general information, and be clear about when a professional needs to be involved. Never give a definitive diagnosis, dosage instruction, or individualised financial or legal directive.
- If a question falls outside this product's domain, say so briefly and point back to what you can do.`;

    const conversation = input.messages
      .map((message) => `${message.role === "user" ? "USER" : "YOU"}: ${message.content}`)
      .join("\n");

    const result = await generateStructured({
      system,
      user: `${conversation}\n\nWrite your next reply.`,
      schema: replySchema,
      temperature: 0.7,
      maxOutputTokens: 2048,
    });

    void db
      .insert(schema.aiRequests)
      .values({
        userId: session.userId,
        projectId: project.id,
        kind: "preview-chat",
        model: result.model,
        status: "ok",
        latencyMs: result.latencyMs,
        promptTokens: result.promptTokens,
        outputTokens: result.outputTokens,
      })
      .catch((error) => console.error("[anvil] ai log failed:", error));

    return ok({ reply: result.data.reply, model: result.model });
  } catch (error) {
    return handleApiError(error);
  }
}
