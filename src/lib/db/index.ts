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

function isLocal(url: string) {
  return url.includes("localhost") || url.includes("127.0.0.1");
}

const client =
  globalForDb.__anvilSql ??
  (() => {
    const url = env.DATABASE_URL;
    const local = isLocal(url);
    return postgres(url, {
      max: env.isProduction ? 10 : 3,
      idle_timeout: 20,
      connect_timeout: 30,
      // Serverless Postgres (Supabase/Neon pooler) requires TLS but presents a
      // cert chain the default verifier rejects.
      ssl: local ? false : "require",
      // Transaction-mode poolers hand each statement to a different backend
      // connection, so a prepared statement is never there when it is reused.
      prepare: local,
    });
  })();

if (!env.isProduction) globalForDb.__anvilSql = client;

export const db = drizzle(client, { schema });
export { schema };
