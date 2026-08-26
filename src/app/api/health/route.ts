import { sql } from "drizzle-orm";

import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Liveness probe for the deployment: confirms the process is up *and* that it
 * can actually reach Postgres, which is the failure a plain 200 would hide.
 */
export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return Response.json({ status: "ok", database: "up" });
  } catch (error) {
    console.error("[anvil] health check failed:", error);
    return Response.json({ status: "degraded", database: "down" }, { status: 503 });
  }
}
