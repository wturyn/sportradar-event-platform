import { createDatabase } from "@sep/db";
import { eventId, incidentId, orThrow } from "@sep/domain";
import { openApiDocumentOf } from "@sep/http";
import { v7 as uuidv7 } from "uuid";
import { buildApp } from "./app.js";
import { createEventRepository } from "./events/event-repository.js";

export const buildOpenApiDocument = async (): Promise<unknown> => {
  const db = createDatabase({ connectionString: "postgres://unused@127.0.0.1:1/unused" });
  const app = buildApp(
    {
      checkDatabase: () => Promise.resolve(),
      isShuttingDown: () => false,
      db,
      repository: createEventRepository(db),
      newEventId: () => orThrow(eventId(uuidv7())),
      newIncidentId: () => orThrow(incidentId(uuidv7())),
    },
    { logger: false },
  );
  try {
    await app.ready();
    return openApiDocumentOf(app);
  } finally {
    await app.close();
    await db.destroy();
  }
};

export const serializeOpenApiDocument = (document: unknown): string =>
  `${JSON.stringify(document, null, 2)}\n`;
