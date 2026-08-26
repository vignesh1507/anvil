import "server-only";

import { getSession } from "@/lib/auth/session";
import type { SessionPayload } from "@/lib/auth/jwt";
import { unauthorized } from "@/lib/http";

/** Session or a 401 — the single entry point for every protected route. */
export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw unauthorized();
  return session;
}
