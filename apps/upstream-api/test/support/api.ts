import { eventId, incidentId, orThrow } from "@sep/domain";
import { v7 as uuidv7 } from "uuid";
import { buildApp } from "../../src/app.js";
import { createEventRepository } from "../../src/events/event-repository.js";
import type { AppInstance } from "../../src/http/types.js";
import { startDatabase, type TestDatabase } from "./database.js";

export type TestApi = {
  readonly app: AppInstance;
  readonly database: TestDatabase;
  readonly stop: () => Promise<void>;
};

export const startApi = async (): Promise<TestApi> => {
  const database = await startDatabase();
  const app = buildApp(
    {
      checkDatabase: () => Promise.resolve(),
      isShuttingDown: () => false,
      db: database.db,
      repository: createEventRepository(database.db),
      newEventId: () => orThrow(eventId(uuidv7())),
      newIncidentId: () => orThrow(incidentId(uuidv7())),
    },
    { logger: false },
  );
  await app.ready();
  return {
    app,
    database,
    stop: async () => {
      await app.close();
      await database.stop();
    },
  };
};
