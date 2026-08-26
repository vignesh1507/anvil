import { clearSessionCookie } from "@/lib/auth/session";
import { handleApiError, ok } from "@/lib/http";

export async function POST() {
  try {
    await clearSessionCookie();
    return ok({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
