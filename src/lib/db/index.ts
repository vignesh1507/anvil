import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { env } from "@/lib/env";
import * as schema from "@/lib/db/schema";

/**
 * Next dev-mode hot reload re-evaluates modules, so without this the pool would
 * be recreated on every edit until Postgres refuses new connections.
 */
const globalForDb = globalThis as unknown as {
  __anvilSql?: ReturnType<typeof postgres>;
};

const client =
  globalForDb.__anvilSql ??
  postgres(env.DATABASE_URL, {
    max: env.isProduction ? 10 : 3,
    idle_timeout: 20,
    connect_timeout: 30,
    // Serverless Postgres (Supabase/Neon pooler) requires TLS but presents a
    // cert chain the default verifier rejects.
    ssl: env.DATABASE_URL.includes("localhost") ||
      env.DATABASE_URL.includes("127.0.0.1")
      ? false
      : "require",
  });

if (!env.isProduction) globalForDb.__anvilSql = client;

export const db = drizzle(client, { schema });
export { schema };
