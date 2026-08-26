import { getSession } from "@/lib/auth/session";
import { handleApiError, ok } from "@/lib/http";

export async function GET() {
  try {
    const session = await getSession();
    return ok({ user: session });
  } catch (error) {
    return handleApiError(error);
  }
}
