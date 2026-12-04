import { createDatabase } from "@sep/db";
import { openApiDocumentOf } from "@sep/http";
import { findEventDto } from "@sep/read-model";
import { buildApp } from "./app.js";

export const buildOpenApiDocument = async (): Promise<unknown> => {
  const db = createDatabase({ connectionString: "postgres://unused@127.0.0.1:1/unused" });
  const app = buildApp(
    {
      checkDatabase: () => Promise.resolve(),
      isShuttingDown: () => false,
      db,
      loadEvent: (id) => findEventDto(db, id),
      rateLimit: { redis: undefined, max: 1, timeWindowMs: 60_000 },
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
