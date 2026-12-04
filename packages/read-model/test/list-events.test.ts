import type { EventDto, ListEventsQuery } from "@sep/schemas";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { encodeCursor, findEventDto, listEvents } from "../src/index.js";
import {
  competitionOf,
  competitors,
  insertEvent,
  startDatabase,
  type EventSpec,
  type TestDatabase,
} from "./support.js";

let database: TestDatabase;

const [SALZBURG = "", STURM = "", RAPID = "", AUSTRIA = ""] = competitors("football");
const [KAC = "", CAPITALS = ""] = competitors("ice_hockey");
const FOOTBALL_LEAGUE = competitionOf("football");

const at = (day: number, hour = 18) => new Date(Date.UTC(2025, 6, day, hour));

const SPECS: EventSpec[] = [
  {
    sport: "football",
    home: SALZBURG,
    away: STURM,
    startTime: at(1),
    competitionId: FOOTBALL_LEAGUE,
    status: "finished",
  },
  {
    sport: "football",
    home: RAPID,
    away: AUSTRIA,
    startTime: at(1),
    competitionId: FOOTBALL_LEAGUE,
    status: "finished",
  },
  { sport: "football", home: STURM, away: RAPID, startTime: at(1), status: "finished" },
  {
    sport: "football",
    home: AUSTRIA,
    away: SALZBURG,
    startTime: at(2),
    competitionId: FOOTBALL_LEAGUE,
    status: "live",
  },
  {
    sport: "football",
    home: SALZBURG,
    away: RAPID,
    startTime: at(3),
    competitionId: FOOTBALL_LEAGUE,
  },
  { sport: "football", home: STURM, away: AUSTRIA, startTime: at(3) },
  { sport: "football", home: RAPID, away: SALZBURG, startTime: at(4) },
  {
    sport: "football",
    home: SALZBURG,
    away: AUSTRIA,
    startTime: at(5),
    competitionId: FOOTBALL_LEAGUE,
  },
  { sport: "football", home: STURM, away: SALZBURG, startTime: at(6) },
  { sport: "ice_hockey", home: KAC, away: CAPITALS, startTime: at(1), status: "finished" },
  { sport: "ice_hockey", home: CAPITALS, away: KAC, startTime: at(2), status: "live" },
  { sport: "ice_hockey", home: KAC, away: CAPITALS, startTime: at(3) },
];

type Stored = EventSpec & { readonly id: string };
let stored: Stored[] = [];

beforeAll(async () => {
  database = await startDatabase();
  stored = [];
  for (const spec of SPECS) {
    stored.push({ ...spec, id: await insertEvent(database.db, spec) });
  }
}, 120_000);

afterAll(async () => {
  await database.stop();
});

const byStartThenId = (a: Stored, b: Stored) =>
  a.startTime.getTime() - b.startTime.getTime() || a.id.localeCompare(b.id);

const expectedIds = (filter: (event: Stored) => boolean, order: "asc" | "desc" = "asc") => {
  const ascending = stored
    .filter(filter)
    .toSorted(byStartThenId)
    .map((event) => event.id);
  return order === "asc" ? ascending : ascending.toReversed();
};

const walkAllPages = async (query: ListEventsQuery): Promise<{ ids: string[]; pages: number }> => {
  const ids: string[] = [];
  let cursor: string | undefined;
  let pages = 0;
  do {
    const result = await listEvents(
      database.db,
      cursor === undefined ? query : { ...query, cursor },
    );
    if (!result.ok) {
      throw new Error("unexpected invalid cursor");
    }
    pages += 1;
    ids.push(...result.value.items.map((item: EventDto) => item.id));
    cursor = result.value.nextCursor ?? undefined;
  } while (cursor !== undefined && pages < 100);
  return { ids, pages };
};

describe("listEvents pagination", () => {
  const cases: { name: string; query: ListEventsQuery; filter: (event: Stored) => boolean }[] = [
    { name: "no filter", query: {}, filter: () => true },
    { name: "sport", query: { sport: "football" }, filter: (event) => event.sport === "football" },
    {
      name: "sport and status",
      query: { sport: "football", status: "finished" },
      filter: (event) => event.sport === "football" && event.status === "finished",
    },
    {
      name: "competition",
      query: { competitionId: FOOTBALL_LEAGUE },
      filter: (event) => event.competitionId === FOOTBALL_LEAGUE,
    },
    {
      name: "competitor at home or away",
      query: { competitorId: SALZBURG },
      filter: (event) => event.home === SALZBURG || event.away === SALZBURG,
    },
    {
      name: "time range, from included and to excluded",
      query: { from: at(2).toISOString(), to: at(5).toISOString() },
      filter: (event) => event.startTime >= at(2) && event.startTime < at(5),
    },
    {
      name: "competitor and status",
      query: { competitorId: SALZBURG, status: "scheduled" },
      filter: (event) =>
        (event.home === SALZBURG || event.away === SALZBURG) &&
        (event.status ?? "scheduled") === "scheduled",
    },
  ];

  for (const { name, query, filter } of cases) {
    for (const order of ["asc", "desc"] as const) {
      it(`returns every event once, in order, for ${name} (${order}) with any page size`, async () => {
        const expected = expectedIds(filter, order);
        expect(expected.length).toBeGreaterThan(0);
        for (let limit = 1; limit <= 7; limit += 1) {
          const { ids, pages } = await walkAllPages({ ...query, order, limit });
          expect(ids).toEqual(expected);
          expect(pages).toBe(Math.max(1, Math.ceil(expected.length / limit)));
        }
      });
    }
  }

  it("returns an empty last page with no cursor", async () => {
    const result = await listEvents(database.db, { sport: "volleyball" });

    expect(result).toEqual({ ok: true, value: { items: [], nextCursor: null } });
  });

  it("uses 20 as the default page size", async () => {
    const result = await listEvents(database.db, {});

    expect(result.ok && result.value.items.length).toBe(SPECS.length);
  });
});

describe("listEvents cursor", () => {
  it.each(["not-base64-json", encodeCursor({ startTime: at(1), id: "x" }).slice(0, -2), "e30"])(
    "rejects the invalid cursor %s",
    async (cursor) => {
      expect(await listEvents(database.db, { cursor })).toEqual({
        ok: false,
        error: { code: "INVALID_CURSOR" },
      });
    },
  );
});

describe("findEventDto", () => {
  it("returns the names of the competitors and the competition, and the live state", async () => {
    const live = stored.find((event) => event.sport === "football" && event.status === "live");

    const dto = await findEventDto(database.db, live?.id ?? "");

    expect(dto).toMatchObject({
      status: "live",
      homeCompetitor: { id: AUSTRIA, name: "Austria" },
      awayCompetitor: { id: SALZBURG, name: "Salzburg" },
      competition: { id: FOOTBALL_LEAGUE, name: "Football League" },
      periods: [{ period: 1, periodKind: "regular", home: 0, away: 0 }],
      live: { period: 1, periodKind: "regular", phase: "playing" },
    });
  });
});
