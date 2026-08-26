/**
 * Applies drizzle migrations. Run as part of deploy (`npm run db:migrate`)
 * and locally after `npm run db:generate`.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const isLocal = url.includes("localhost") || url.includes("127.0.0.1");
  const client = postgres(url, {
    max: 1,
    ssl: isLocal ? false : "require",
    prepare: isLocal,
  });

  try {
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
    console.log("Migrations applied.");
  } catch (error) {
    console.error("Migration failed:", error);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

void main();
