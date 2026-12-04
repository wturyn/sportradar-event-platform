import { Kysely, PostgresDialect } from "kysely";
import pg from "pg";
import type { Database } from "./database.js";

export type ConnectionOptions = {
  readonly connectionString: string;
  readonly maxConnections?: number;
};

export const createDatabase = (options: ConnectionOptions): Kysely<Database> =>
  new Kysely<Database>({
    dialect: new PostgresDialect({
      pool: new pg.Pool({
        connectionString: options.connectionString,
        max: options.maxConnections ?? 10,
      }),
    }),
  });
