import { Kysely, PostgresDialect } from "kysely";
import pg from "pg";
import type { Database } from "./database.js";

export type ConnectionOptions = {
  readonly connectionString: string;
  readonly maxConnections?: number;
  readonly connectionTimeoutMs?: number;
  readonly onPoolError?: (error: Error) => void;
};

const DEFAULT_MAX_CONNECTIONS = 10;
const DEFAULT_CONNECTION_TIMEOUT_MS = 5000;

export const createDatabase = (options: ConnectionOptions): Kysely<Database> => {
  const pool = new pg.Pool({
    connectionString: options.connectionString,
    max: options.maxConnections ?? DEFAULT_MAX_CONNECTIONS,
    connectionTimeoutMillis: options.connectionTimeoutMs ?? DEFAULT_CONNECTION_TIMEOUT_MS,
  });
  pool.on("error", (error) => {
    options.onPoolError?.(error);
  });
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
};
