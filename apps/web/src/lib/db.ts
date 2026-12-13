import { createDb, type Db } from "@squint/db";
import { env } from "./env";

// Kept on globalThis so `next dev` reloads do not open new connection pools.
const globalForDb = globalThis as unknown as { squintDb?: Db };

export const db = globalForDb.squintDb ?? createDb(env.DATABASE_URL);

if (process.env.NODE_ENV !== "production") {
  globalForDb.squintDb = db;
}
