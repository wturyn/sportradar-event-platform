import { randomUUID } from "node:crypto";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import type { Insertable, Kysely } from "kysely";
import pg from "pg";
import { createDatabase, migrateToLatest, type Database, type EventsTable } from "../src/index.js";

export const POSTGRES_IMAGE = "postgres:19.0-alpine";

export type TestDatabase = {
  readonly db: Kysely<Database>;
  readonly connectionString: string;
  readonly stop: () => Promise<void>;
};

export const startDatabase = async (): Promise<TestDatabase> => {
  const container = await new PostgreSqlContainer(POSTGRES_IMAGE).start();
  const connectionString = container.getConnectionUri();
  const db = createDatabase({ connectionString });
  await migrateToLatest(db);
  return {
    db,
    connectionString,
    stop: async () => {
      await db.destroy();
      await container.stop();
    },
  };
};

export type PgErrorInfo = {
  readonly code: string | undefined;
  readonly constraint: string | undefined;
};

export const pgErrorOf = async (query: Promise<unknown>): Promise<PgErrorInfo | undefined> => {
  try {
    await query;
    return undefined;
  } catch (error) {
    if (error instanceof pg.DatabaseError) {
      return { code: error.code, constraint: error.constraint };
    }
    throw error;
  }
};

export const insertCompetitor = async (
  db: Kysely<Database>,
  sport: Database["sports"]["code"],
  name = `Competitor ${randomUUID()}`,
): Promise<string> => {
  const row = await db
    .insertInto("competitors")
    .values({ sport, name })
    .returning("id")
    .executeTakeFirstOrThrow();
  return row.id;
};

export const insertCompetition = async (
  db: Kysely<Database>,
  sport: Database["sports"]["code"],
  name = `Competition ${randomUUID()}`,
): Promise<string> => {
  const row = await db
    .insertInto("competitions")
    .values({ sport, name })
    .returning("id")
    .executeTakeFirstOrThrow();
  return row.id;
};

export const scheduledEventRow = (
  values: Pick<Insertable<EventsTable>, "sport" | "home_competitor_id" | "away_competitor_id"> &
    Partial<Insertable<EventsTable>>,
): Insertable<EventsTable> => ({
  id: randomUUID(),
  competition_id: null,
  start_time: new Date("2025-07-18T16:30:00Z"),
  venue: null,
  status: "scheduled",
  current_period: null,
  current_period_kind: null,
  phase: null,
  version: 1,
  ...values,
});
