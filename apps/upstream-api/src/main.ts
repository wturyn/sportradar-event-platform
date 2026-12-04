import { createDatabase } from "@sep/db";
import type { LoggerOptions } from "./http/types.js";
import { sql } from "kysely";
import { buildApp } from "./app.js";
import { ConfigError, loadConfig, type Config } from "./config.js";

const loggerOptions = (config: Config): LoggerOptions =>
  config.LOG_FORMAT === "pretty"
    ? { level: config.LOG_LEVEL, transport: { target: "pino-pretty" } }
    : { level: config.LOG_LEVEL };

const readConfig = (): Config => {
  try {
    return loadConfig(process.env);
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
};

const config = readConfig();
const db = createDatabase({
  connectionString: config.DATABASE_URL,
  onPoolError: (error) => {
    app.log.error({ err: error }, "database connection lost");
  },
});
let shuttingDown = false;

const app = buildApp(
  {
    checkDatabase: async () => {
      await sql`SELECT 1`.execute(db);
    },
    isShuttingDown: () => shuttingDown,
  },
  { logger: loggerOptions(config) },
);

const shutdown = async (signal: string): Promise<void> => {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  app.log.info({ signal }, "shutting down");
  const timer = setTimeout(() => {
    app.log.error("shutdown timeout reached, exiting");
    process.exit(1);
  }, config.SHUTDOWN_TIMEOUT_MS);
  timer.unref();
  await app.close();
  await db.destroy();
  clearTimeout(timer);
  app.log.info("shutdown complete");
};

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => {
    void shutdown(signal);
  });
}

await app.listen({ host: config.HOST, port: config.PORT });
