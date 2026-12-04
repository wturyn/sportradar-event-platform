import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEMO_COMPETITIONS, DEMO_COMPETITORS, seedDemoData } from "../src/index.js";
import { startDatabase, type TestDatabase } from "./database.js";

let database: TestDatabase;

beforeAll(async () => {
  database = await startDatabase();
}, 120_000);

afterAll(async () => {
  await database.stop();
});

const countRows = async () => ({
  competitors: (await database.db.selectFrom("competitors").select("id").execute()).length,
  competitions: (await database.db.selectFrom("competitions").select("id").execute()).length,
});

describe("seedDemoData", () => {
  it("inserts the demo competitors and competitions with their fixed ids", async () => {
    await seedDemoData(database.db);

    const competitors = await database.db
      .selectFrom("competitors")
      .select(["id", "sport", "name"])
      .orderBy("id")
      .execute();
    const competitions = await database.db
      .selectFrom("competitions")
      .select(["id", "sport", "name"])
      .orderBy("id")
      .execute();

    expect(competitors).toEqual(DEMO_COMPETITORS);
    expect(competitions).toEqual(DEMO_COMPETITIONS);
  });

  it("can run again with no change", async () => {
    await seedDemoData(database.db);
    const before = await countRows();

    await seedDemoData(database.db);

    expect(await countRows()).toEqual(before);
    expect(before).toEqual({
      competitors: DEMO_COMPETITORS.length,
      competitions: DEMO_COMPETITIONS.length,
    });
  });

  it("gives each sport at least two competitors and one competition", () => {
    for (const sport of ["football", "ice_hockey", "volleyball"] as const) {
      expect(
        DEMO_COMPETITORS.filter((entry) => entry.sport === sport).length,
      ).toBeGreaterThanOrEqual(2);
      expect(DEMO_COMPETITIONS.filter((entry) => entry.sport === sport)).toHaveLength(1);
    }
  });
});
