import { randomUUID } from "node:crypto";
import {
  createDatabase,
  DEMO_COMPETITIONS,
  DEMO_COMPETITORS,
  migrateToLatest,
  seedDemoData,
  type Database,
  type EventStatusValue,
  type SportCode,
} from "@sep/db";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import type { Kysely } from "kysely";

export const POSTGRES_IMAGE = "postgres:19.0-alpine";

export type TestDatabase = {
  readonly db: Kysely<Database>;
  readonly stop: () => Promise<void>;
};

export const startDatabase = async (): Promise<TestDatabase> => {
  const container = await new PostgreSqlContainer(POSTGRES_IMAGE).start();
  const db = createDatabase({ connectionString: container.getConnectionUri() });
  await migrateToLatest(db);
  await seedDemoData(db);
  return {
    db,
    stop: async () => {
      await db.destroy();
      await container.stop();
    },
  };
};

export const competitors = (sport: SportCode): string[] =>
  DEMO_COMPETITORS.filter((entry) => entry.sport === sport).map((entry) => entry.id);

export const competitionOf = (sport: SportCode): string => {
  const entry = DEMO_COMPETITIONS.find((competition) => competition.sport === sport);
  if (entry === undefined) {
    throw new Error(`No demo competition for ${sport}`);
  }
  return entry.id;
};

export type EventSpec = {
  readonly sport: SportCode;
  readonly home: string;
  readonly away: string;
  readonly startTime: Date;
  readonly status?: EventStatusValue;
  readonly competitionId?: string | null;
};

export const insertEvent = async (db: Kysely<Database>, spec: EventSpec): Promise<string> => {
  const id = randomUUID();
  const status = spec.status ?? "scheduled";
  const started = status !== "scheduled";
  await db
    .insertInto("events")
    .values({
      id,
      sport: spec.sport,
      home_competitor_id: spec.home,
      away_competitor_id: spec.away,
      competition_id: spec.competitionId ?? null,
      start_time: spec.startTime,
      venue: null,
      status,
      current_period: started ? 1 : null,
      current_period_kind: started ? "regular" : null,
      phase: status === "live" ? "playing" : null,
      version: 1,
    })
    .execute();
  if (started) {
    await db
      .insertInto("event_periods")
      .values({ event_id: id, period: 1, period_kind: "regular" })
      .execute();
  }
  return id;
};
