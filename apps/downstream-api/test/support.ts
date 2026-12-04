import { randomUUID } from "node:crypto";
import {
  createDatabase,
  DEMO_COMPETITORS,
  migrateToLatest,
  seedDemoData,
  type Database,
  type EventStatusValue,
} from "@sep/db";
import type { AppInstance } from "@sep/http";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import type { Kysely } from "kysely";
import { buildApp } from "../src/app.js";

export const POSTGRES_IMAGE = "postgres:19.0-alpine";

export type TestApi = {
  readonly app: AppInstance;
  readonly db: Kysely<Database>;
  readonly stop: () => Promise<void>;
};

export const startApi = async (): Promise<TestApi> => {
  const container = await new PostgreSqlContainer(POSTGRES_IMAGE).start();
  const db = createDatabase({ connectionString: container.getConnectionUri() });
  await migrateToLatest(db);
  await seedDemoData(db);
  const app = buildApp(
    { checkDatabase: () => Promise.resolve(), isShuttingDown: () => false, db },
    { logger: false },
  );
  await app.ready();
  return {
    app,
    db,
    stop: async () => {
      await app.close();
      await db.destroy();
      await container.stop();
    },
  };
};

const football = DEMO_COMPETITORS.filter((entry) => entry.sport === "football").map(
  (entry) => entry.id,
);

let day = 0;

export const insertEvent = async (
  db: Kysely<Database>,
  status: EventStatusValue,
  version = 1,
): Promise<string> => {
  const id = randomUUID();
  day += 1;
  const started = status !== "scheduled";
  await db
    .insertInto("events")
    .values({
      id,
      sport: "football",
      home_competitor_id: football[0] ?? "",
      away_competitor_id: football[1] ?? "",
      competition_id: null,
      start_time: new Date(Date.UTC(2025, 0, day, 18)),
      venue: null,
      status,
      current_period: started ? 1 : null,
      current_period_kind: started ? "regular" : null,
      phase: status === "live" ? "playing" : null,
      version,
    })
    .execute();
  return id;
};
