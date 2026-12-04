import type { Kysely } from "kysely";
import type { Database, SportCode } from "./database.js";

export type DemoEntry = {
  readonly id: string;
  readonly sport: SportCode;
  readonly name: string;
};

export const DEMO_COMPETITORS: readonly DemoEntry[] = [
  { id: "01900000-0000-7000-8000-000000000101", sport: "football", name: "Salzburg" },
  { id: "01900000-0000-7000-8000-000000000102", sport: "football", name: "Sturm" },
  { id: "01900000-0000-7000-8000-000000000103", sport: "football", name: "Rapid" },
  { id: "01900000-0000-7000-8000-000000000104", sport: "football", name: "Austria" },
  { id: "01900000-0000-7000-8000-000000000201", sport: "ice_hockey", name: "KAC" },
  { id: "01900000-0000-7000-8000-000000000202", sport: "ice_hockey", name: "Capitals" },
  { id: "01900000-0000-7000-8000-000000000203", sport: "ice_hockey", name: "Black Wings" },
  { id: "01900000-0000-7000-8000-000000000204", sport: "ice_hockey", name: "99ers" },
  { id: "01900000-0000-7000-8000-000000000301", sport: "volleyball", name: "Tirol" },
  { id: "01900000-0000-7000-8000-000000000302", sport: "volleyball", name: "Graz" },
];

export const DEMO_COMPETITIONS: readonly DemoEntry[] = [
  { id: "01900000-0000-7000-8000-000000001101", sport: "football", name: "Football League" },
  { id: "01900000-0000-7000-8000-000000001201", sport: "ice_hockey", name: "Ice Hockey League" },
  { id: "01900000-0000-7000-8000-000000001301", sport: "volleyball", name: "Volleyball League" },
];

export const seedDemoData = async (db: Kysely<Database>): Promise<void> => {
  await db.transaction().execute(async (trx) => {
    await trx
      .insertInto("competitors")
      .values(DEMO_COMPETITORS.map((entry) => ({ ...entry })))
      .onConflict((conflict) => conflict.doNothing())
      .execute();
    await trx
      .insertInto("competitions")
      .values(DEMO_COMPETITIONS.map((entry) => ({ ...entry })))
      .onConflict((conflict) => conflict.doNothing())
      .execute();
  });
};
