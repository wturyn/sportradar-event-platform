import { createDatabase } from "@sep/db";
import { createShutdownState, exitOnConfigError, loggerOptions, runServer } from "@sep/http";
import { sql } from "kysely";
import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";

const config = exitOnConfigError(() => loadConfig(process.env));
const shutdown = createShutdownState();

const db = createDatabase({
  connectionString: config.READ_DATABASE_URL,
  onPoolError: (error) => {
    app.log.error({ err: error }, "database connection lost");
  },
});

const app = buildApp(
  {
    checkDatabase: async () => {
      await sql`SELECT 1`.execute(db);
    },
    isShuttingDown: shutdown.isShuttingDown,
    db,
  },
  { logger: loggerOptions(config) },
);

await runServer(app, shutdown, { config, onClose: () => db.destroy() });
