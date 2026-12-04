import {
  applyIncident,
  competitorId,
  eventId,
  orThrow,
  reschedule,
  type Event,
  type EventRepository,
  type Incident,
} from "@sep/domain";
import { v7 as uuidv7 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createEventRepository } from "../src/events/event-repository.js";
import { startDatabase, type TestDatabase } from "./support/database.js";
import {
  ended,
  footballEvent,
  ICE_HOCKEY_LEAGUE,
  KAC,
  periodEnded,
  periodStarted,
  RAPID,
  SALZBURG,
  scored,
  started,
  STURM,
} from "./support/events.js";

let database: TestDatabase;
let repository: EventRepository;

beforeAll(async () => {
  database = await startDatabase();
  repository = createEventRepository(database.db);
}, 120_000);

afterAll(async () => {
  await database.stop();
});

const created = async (event = footballEvent()) => {
  expect(await repository.create(event)).toEqual({ ok: true, value: undefined });
  return event;
};

const applyAndSave = async (event: Event, incident: Incident): Promise<Event> => {
  const next = orThrow(applyIncident(event, incident));
  expect(await repository.save(next, event.version, incident)).toEqual({
    ok: true,
    value: undefined,
  });
  return next;
};

describe("event repository", () => {
  it("loads a created event exactly as it was saved", async () => {
    const event = await created();

    expect(await repository.load(event.id)).toEqual(event);
  });

  it("returns undefined for an unknown event", async () => {
    expect(await repository.load(orThrow(eventId(uuidv7())))).toBeUndefined();
  });

  it("keeps every state of a full match equal after load", async () => {
    const incidents = [
      started(),
      scored(SALZBURG),
      periodEnded(1),
      periodStarted(2),
      scored(STURM),
      scored(SALZBURG),
      periodEnded(2),
      ended(),
    ];
    let event: Event = await created();

    for (const incident of incidents) {
      event = await applyAndSave(event, incident);
      expect(await repository.load(event.id)).toEqual(event);
    }

    expect(event).toMatchObject({ status: "finished", score: { home: 2, away: 1 }, version: 9 });
  });

  it("stores incidents with sequence numbers and payloads", async () => {
    let event: Event = await created();
    for (const incident of [started(), scored(STURM), periodEnded(1)]) {
      event = await applyAndSave(event, incident);
    }

    const rows = await database.db
      .selectFrom("incidents")
      .select(["sequence", "type", "payload"])
      .where("event_id", "=", event.id)
      .orderBy("sequence")
      .execute();

    expect(rows).toEqual([
      { sequence: 1, type: "event_started", payload: {} },
      { sequence: 2, type: "points_scored", payload: { competitorId: STURM, points: 1 } },
      { sequence: 3, type: "period_ended", payload: { period: 1, periodKind: "regular" } },
    ]);
  });

  describe("create errors", () => {
    it("returns DUPLICATE_EVENT with the id of the existing event", async () => {
      const first = await created();
      const second = footballEvent({ startTime: first.startTime });

      expect(await repository.create(second)).toEqual({
        ok: false,
        error: { code: "DUPLICATE_EVENT", existingEventId: first.id },
      });
    });

    it.each([
      {
        name: "an unknown home competitor",
        field: "homeCompetitorId",
        overrides: { homeCompetitorId: orThrow(competitorId(uuidv7())) },
      },
      {
        name: "an away competitor from another sport",
        field: "awayCompetitorId",
        overrides: { homeCompetitorId: RAPID, awayCompetitorId: KAC },
      },
      {
        name: "a competition from another sport",
        field: "competitionId",
        overrides: { competitionId: ICE_HOCKEY_LEAGUE },
      },
    ] as const)("returns UNKNOWN_REFERENCE $field for $name", async ({ field, overrides }) => {
      expect(await repository.create(footballEvent(overrides))).toEqual({
        ok: false,
        error: { code: "UNKNOWN_REFERENCE", field },
      });
    });
  });

  describe("save errors", () => {
    it("returns VERSION_MISMATCH for a stale version and changes nothing", async () => {
      const event = await created();
      const live = orThrow(applyIncident(event, started()));
      await repository.save(live, event.version, started());
      const stale = orThrow(applyIncident(event, started()));

      expect(await repository.save(stale, event.version, started())).toEqual({
        ok: false,
        error: { code: "VERSION_MISMATCH", expectedVersion: event.version },
      });
      expect(await repository.load(event.id)).toEqual(live);
    });

    it("accepts only one of two parallel saves from the same version", async () => {
      const event = await created();
      const first = orThrow(applyIncident(event, started()));
      const second = orThrow(applyIncident(event, started()));

      const results = await Promise.all([
        repository.save(first, event.version, started()),
        repository.save(second, event.version, started()),
      ]);

      expect(results.filter((result) => result.ok)).toHaveLength(1);
      expect(results.filter((result) => !result.ok)).toEqual([
        { ok: false, error: { code: "VERSION_MISMATCH", expectedVersion: event.version } },
      ]);
      const incidents = await database.db
        .selectFrom("incidents")
        .select("sequence")
        .where("event_id", "=", event.id)
        .execute();
      expect(incidents).toEqual([{ sequence: 1 }]);
    });

    it("returns DUPLICATE_EVENT when a reschedule hits another event", async () => {
      const first = await created();
      const second = await created();
      const moved = orThrow(reschedule(second, { startTime: first.startTime }));

      expect(await repository.save(moved, second.version)).toEqual({
        ok: false,
        error: { code: "DUPLICATE_EVENT", existingEventId: first.id },
      });
      expect(await repository.load(second.id)).toEqual(second);
    });
  });
});
