// Applies the migrations in packages/db/migrations. Production runs this once before web and
// worker start (the `migrate` service in docker-compose.prod.yml). It uses drizzle-orm's own
// migrator, so the image needs no dev dependencies; it records applied migrations in the same
// table as `pnpm db:migrate` (drizzle-kit), so both can be used on the same database.

import path from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDb } from "./client";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is not set");

const db = createDb(databaseUrl);
try {
  await migrate(db, { migrationsFolder: path.resolve(import.meta.dirname, "../migrations") });
  console.log("[migrate] the database is up to date");
} finally {
  await db.$client.end();
}
