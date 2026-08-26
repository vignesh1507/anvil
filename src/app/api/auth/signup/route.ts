import { eq } from "drizzle-orm";

import { db, schema } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { createSessionCookie } from "@/lib/auth/session";
import { AppError, handleApiError, ok, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { signupSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "local";
    if (!rateLimit(`signup:${ip}`, 10, 60_000).allowed) {
      throw new AppError("Too many attempts. Wait a minute.", 429, "rate_limited");
    }

    const { name, email, password } = signupSchema.parse(await readJson(request));
    const normalizedEmail = email.toLowerCase();

    const [existing] = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, normalizedEmail))
      .limit(1);

    if (existing) {
      throw new AppError(
        "An account with that email already exists.",
        409,
        "email_taken",
      );
    }

    const [user] = await db
      .insert(schema.users)
      .values({
        name,
        email: normalizedEmail,
        passwordHash: await hashPassword(password),
      })
      .returning();

    await createSessionCookie({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    return ok({ user: { id: user.id, email: user.email, name: user.name } }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
