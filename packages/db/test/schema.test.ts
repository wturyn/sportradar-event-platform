import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, migrateToLatest } from "../src/index.js";
import {
  insertCompetition,
  insertCompetitor,
  pgErrorOf,
  scheduledEventRow,
  startDatabase,
  type TestDatabase,
} from "./database.js";

let database: TestDatabase;

beforeAll(async () => {
  database = await startDatabase();
}, 120_000);

afterAll(async () => {
  await database.stop();
});

const footballPair = async () => {
  const home = await insertCompetitor(database.db, "football");
  const away = await insertCompetitor(database.db, "football");
  return { sport: "football" as const, home_competitor_id: home, away_competitor_id: away };
};

describe("migrations", () => {
  it("do nothing when the database is up to date", async () => {
    const db = createDatabase({ connectionString: database.connectionString, maxConnections: 1 });
    try {
      expect(await migrateToLatest(db)).toEqual([]);
    } finally {
      await db.destroy();
    }
  });

  it("insert the three sports", async () => {
    const sports = await database.db.selectFrom("sports").select("code").orderBy("code").execute();

    expect(sports.map((sport) => sport.code)).toEqual(["football", "ice_hockey", "volleyball"]);
  });

  it("create all planned indexes", async () => {
    const rows = await sql<{ indexname: string }>`
      SELECT indexname FROM pg_indexes WHERE tablename = 'events' ORDER BY indexname
    `.execute(database.db);

    expect(rows.rows.map((row) => row.indexname)).toEqual([
      "events_away_competitor_idx",
      "events_competition_idx",
      "events_home_competitor_idx",
      "events_live_idx",
      "events_natural_key",
      "events_pkey",
      "events_sport_idx",
      "events_sport_status_idx",
      "events_start_time_idx",
    ]);
  });
});

describe("defaults", () => {
  it("generate UUIDv7 ids", async () => {
    const id = await insertCompetitor(database.db, "volleyball");

    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe("events constraints", () => {
  it("accept a valid scheduled event", async () => {
    const pair = await footballPair();

    expect(
      await pgErrorOf(database.db.insertInto("events").values(scheduledEventRow(pair)).execute()),
    ).toBeUndefined();
  });

  it("reject a competitor from another sport", async () => {
    const pair = await footballPair();
    const hockeyTeam = await insertCompetitor(database.db, "ice_hockey");
    const row = scheduledEventRow({ ...pair, home_competitor_id: hockeyTeam });

    expect(await pgErrorOf(database.db.insertInto("events").values(row).execute())).toEqual({
      code: "23503",
      constraint: "events_home_competitor_fk",
    });
  });

  it("reject an unknown competitor", async () => {
    const pair = await footballPair();
    const row = scheduledEventRow({ ...pair, away_competitor_id: randomUUID() });

    expect(await pgErrorOf(database.db.insertInto("events").values(row).execute())).toEqual({
      code: "23503",
      constraint: "events_away_competitor_fk",
    });
  });

  it("reject a competition from another sport", async () => {
    const pair = await footballPair();
    const league = await insertCompetition(database.db, "volleyball");
    const row = scheduledEventRow({ ...pair, competition_id: league });

    expect(await pgErrorOf(database.db.insertInto("events").values(row).execute())).toEqual({
      code: "23503",
      constraint: "events_competition_fk",
    });
  });

  it("reject the same competitor on both sides", async () => {
    const pair = await footballPair();
    const row = scheduledEventRow({ ...pair, away_competitor_id: pair.home_competitor_id });

    expect(await pgErrorOf(database.db.insertInto("events").values(row).execute())).toEqual({
      code: "23514",
      constraint: "events_different_competitors_check",
    });
  });

  it("reject a duplicate of the natural key", async () => {
    const pair = await footballPair();
    await database.db.insertInto("events").values(scheduledEventRow(pair)).execute();

    expect(
      await pgErrorOf(database.db.insertInto("events").values(scheduledEventRow(pair)).execute()),
    ).toEqual({ code: "23505", constraint: "events_natural_key" });
  });

  it.each([
    { name: "a scheduled event with a phase", values: { phase: "playing" as const } },
    { name: "a scheduled event with a score", values: { home_score: 1 } },
    {
      name: "a live event without a phase",
      values: {
        status: "live" as const,
        current_period: 1,
        current_period_kind: "regular" as const,
      },
    },
    {
      name: "a finished event with a phase",
      values: {
        status: "finished" as const,
        current_period: 2,
        current_period_kind: "regular" as const,
        phase: "break" as const,
      },
    },
  ])("reject $name", async ({ values }) => {
    const pair = await footballPair();
    const row = scheduledEventRow({ ...pair, ...values });

    expect(await pgErrorOf(database.db.insertInto("events").values(row).execute())).toEqual({
      code: "23514",
      constraint: "events_state_check",
    });
  });

  it("accept a live event in a break", async () => {
    const pair = await footballPair();
    const row = scheduledEventRow({
      ...pair,
      status: "live",
      current_period: 1,
      current_period_kind: "regular",
      phase: "break",
      home_score: 1,
    });

    expect(await pgErrorOf(database.db.insertInto("events").values(row).execute())).toBeUndefined();
  });
});

describe("incidents constraints", () => {
  it("reject a duplicate sequence for one event", async () => {
    const pair = await footballPair();
    const event = scheduledEventRow(pair);
    await database.db.insertInto("events").values(event).execute();
    const incident = () => ({
      id: randomUUID(),
      event_id: event.id,
      sequence: 1,
      type: "event_started" as const,
      payload: JSON.stringify({}),
      occurred_at: new Date(),
    });
    await database.db.insertInto("incidents").values(incident()).execute();

    expect(
      await pgErrorOf(database.db.insertInto("incidents").values(incident()).execute()),
    ).toEqual({
      code: "23505",
      constraint: "incidents_event_sequence_key",
    });
  });
});
