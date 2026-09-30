import { createDb, type Db } from "@squint/db";
import { env } from "./env";

// `next dev` re-runs modules on every change. Keeping the client on globalThis stops each
// reload from opening a new connection pool.
const globalForDb = globalThis as unknown as { squintDb?: Db };

export const db = globalForDb.squintDb ?? createDb(env.DATABASE_URL);

if (process.env.NODE_ENV !== "production") {
  globalForDb.squintDb = db;
}
