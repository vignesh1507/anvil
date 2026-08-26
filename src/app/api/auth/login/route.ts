import { eq } from "drizzle-orm";

import { db, schema } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { createSessionCookie } from "@/lib/auth/session";
import { AppError, handleApiError, ok, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "local";
    if (!rateLimit(`login:${ip}`, 10, 60_000).allowed) {
      throw new AppError("Too many attempts. Wait a minute.", 429, "rate_limited");
    }

    const { email, password } = loginSchema.parse(await readJson(request));

    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email.toLowerCase()))
      .limit(1);

    // Same message either way so the endpoint can't be used to enumerate emails.
    const invalid = new AppError(
      "That email and password don't match.",
      401,
      "invalid_credentials",
    );
    if (!user) throw invalid;
    if (!(await verifyPassword(password, user.passwordHash))) throw invalid;

    await createSessionCookie({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    return ok({ user: { id: user.id, email: user.email, name: user.name } });
  } catch (error) {
    return handleApiError(error);
  }
}
