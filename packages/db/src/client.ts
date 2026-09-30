import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/** Creates a Drizzle client with its own connection pool. Close it with `db.$client.end()`. */
export function createDb(connectionString: string) {
  return drizzle({ client: new Pool({ connectionString }), schema });
}

export type Db = ReturnType<typeof createDb>;
