import { eventId, incidentId, orThrow } from "@sep/domain";
import { v7 as uuidv7 } from "uuid";
import { buildApp } from "../../src/app.js";
import { createEventRepository } from "../../src/events/event-repository.js";
import type { AppInstance, LoggerOptions } from "@sep/http";
import { startDatabase, type TestDatabase } from "./database.js";

export type TestApi = {
  readonly app: AppInstance;
  readonly database: TestDatabase;
  readonly stop: () => Promise<void>;
};

export type TestApiOptions = {
  readonly logger?: LoggerOptions;
};

export const startApi = async (options: TestApiOptions = {}): Promise<TestApi> => {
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
    { logger: options.logger ?? false },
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
