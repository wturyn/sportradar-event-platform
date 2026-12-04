import { createDatabase } from "@sep/db";
import { eventId, incidentId, orThrow } from "@sep/domain";
import { createShutdownState, exitOnConfigError, loggerOptions, runServer } from "@sep/http";
import { sql } from "kysely";
import { v7 as uuidv7 } from "uuid";
import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createEventRepository } from "./events/event-repository.js";

const config = exitOnConfigError(() => loadConfig(process.env));
const shutdown = createShutdownState();

const db = createDatabase({
  connectionString: config.DATABASE_URL,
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
    repository: createEventRepository(db),
    newEventId: () => orThrow(eventId(uuidv7())),
    newIncidentId: () => orThrow(incidentId(uuidv7())),
  },
  { logger: loggerOptions(config) },
);

await runServer(app, shutdown, { config, onClose: () => db.destroy() });
