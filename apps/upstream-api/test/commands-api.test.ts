import { EventDto, ProblemDetails } from "@sep/schemas";
import { Value } from "typebox/value";
import { v7 as uuidv7 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApi, type TestApi } from "./support/api.js";
import { KAC, SALZBURG, STURM } from "./support/events.js";

let api: TestApi;

beforeAll(async () => {
  api = await startApi();
}, 120_000);

afterAll(async () => {
  await api.stop();
});

const AT = "2025-07-18T18:30:00+02:00";
let day = 0;

const nextStartTime = () => {
  day += 1;
  return new Date(Date.UTC(2025, 8, day, 18)).toISOString();
};

type Created = { readonly id: string; readonly etag: string };

const createEvent = async (startTime = nextStartTime()): Promise<Created> => {
  const response = await api.app.inject({
    method: "POST",
    url: "/events",
    payload: { sport: "football", homeCompetitorId: SALZBURG, awayCompetitorId: STURM, startTime },
  });
  expect(response.statusCode).toBe(201);
  return { id: response.json<{ id: string }>().id, etag: String(response.headers["etag"]) };
};

const addIncident = (id: string, payload: object, ifMatch?: string) =>
  api.app.inject({
    method: "POST",
    url: `/events/${id}/incidents`,
    payload,
    headers: ifMatch === undefined ? {} : { "if-match": ifMatch },
  });

const rescheduleEvent = (id: string, payload: object, ifMatch?: string) =>
  api.app.inject({
    method: "POST",
    url: `/events/${id}/reschedule`,
    payload,
    headers: ifMatch === undefined ? {} : { "if-match": ifMatch },
  });

const expectProblem = (body: unknown, status: number, code: string) => {
  expect(Value.Check(ProblemDetails, body)).toBe(true);
  expect(body).toMatchObject({ status, code });
};

const started = { type: "event_started", occurredAt: AT };
const goal = (competitorId: string) => ({
  type: "points_scored",
  occurredAt: AT,
  competitorId,
  points: 1,
});

describe("POST /events/:id/incidents", () => {
  it("plays a match step by step, with a new ETag after each incident", async () => {
    const event = await createEvent();
    const incidents = [
      started,
      goal(SALZBURG),
      { type: "period_ended", occurredAt: AT, period: 1, periodKind: "regular" },
      { type: "period_started", occurredAt: AT, period: 2, periodKind: "regular" },
      goal(STURM),
      goal(SALZBURG),
      { type: "period_ended", occurredAt: AT, period: 2, periodKind: "regular" },
      { type: "event_ended", occurredAt: AT },
    ];
    let etag = event.etag;

    for (const [index, incident] of incidents.entries()) {
      const response = await addIncident(event.id, incident, etag);
      expect(response.statusCode).toBe(201);
      etag = String(response.headers["etag"]);
      expect(etag).toBe(`"${index + 2}"`);
      expect(Value.Check(EventDto, response.json())).toBe(true);
    }

    const final = await api.app.inject({ method: "GET", url: `/events/${event.id}` });
    expect(final.json()).toMatchObject({
      status: "finished",
      score: { home: 2, away: 1 },
      periods: [
        { period: 1, periodKind: "regular", home: 1, away: 0 },
        { period: 2, periodKind: "regular", home: 1, away: 1 },
      ],
      live: null,
      version: 9,
    });
  });

  it("shows the live state during a break", async () => {
    const event = await createEvent();
    const live = await addIncident(event.id, started, event.etag);
    const inBreak = await addIncident(
      event.id,
      { type: "period_ended", occurredAt: AT, period: 1, periodKind: "regular" },
      String(live.headers["etag"]),
    );

    expect(inBreak.json()).toMatchObject({
      status: "live",
      live: { period: 1, periodKind: "regular", phase: "break" },
    });
  });

  it("returns 428 PRECONDITION_REQUIRED without If-Match", async () => {
    const event = await createEvent();

    const response = await addIncident(event.id, started);

    expect(response.statusCode).toBe(428);
    expectProblem(response.json(), 428, "PRECONDITION_REQUIRED");
  });

  it.each(["7", 'W/"1"', '"one"', "*"])(
    "returns 400 for the If-Match value %s",
    async (ifMatch) => {
      const event = await createEvent();

      const response = await addIncident(event.id, started, ifMatch);

      expect(response.statusCode).toBe(400);
      expectProblem(response.json(), 400, "VALIDATION_ERROR");
    },
  );

  it("returns 412 VERSION_MISMATCH for an old ETag and changes nothing", async () => {
    const event = await createEvent();
    await addIncident(event.id, started, event.etag);

    const response = await addIncident(event.id, goal(SALZBURG), event.etag);

    expect(response.statusCode).toBe(412);
    expectProblem(response.json(), 412, "VERSION_MISMATCH");
    const current = await api.app.inject({ method: "GET", url: `/events/${event.id}` });
    expect(current.json()).toMatchObject({ version: 2, score: { home: 0, away: 0 } });
  });

  it("accepts one of two parallel requests with the same If-Match", async () => {
    const event = await createEvent();

    const responses = await Promise.all([
      addIncident(event.id, started, event.etag),
      addIncident(event.id, started, event.etag),
    ]);

    expect(responses.map((response) => response.statusCode).toSorted((a, b) => a - b)).toEqual([
      201, 412,
    ]);
    const incidents = await api.database.db
      .selectFrom("incidents")
      .select("sequence")
      .where("event_id", "=", event.id)
      .execute();
    expect(incidents).toEqual([{ sequence: 1 }]);
  });

  it("returns 404 EVENT_NOT_FOUND for an unknown event", async () => {
    const response = await addIncident(uuidv7(), started, '"1"');

    expect(response.statusCode).toBe(404);
    expectProblem(response.json(), 404, "EVENT_NOT_FOUND");
  });

  it.each([
    {
      name: "a goal before the start",
      setup: [],
      incident: goal(SALZBURG),
      code: "INVALID_TRANSITION",
    },
    {
      name: "a goal for a competitor outside the event",
      setup: [started],
      incident: goal(KAC),
      code: "COMPETITOR_NOT_IN_EVENT",
    },
    {
      name: "two points in football",
      setup: [started],
      incident: { ...goal(SALZBURG), points: 2 },
      code: "INVALID_POINTS",
    },
    {
      name: "the end of the wrong period",
      setup: [started],
      incident: { type: "period_ended", occurredAt: AT, period: 2, periodKind: "regular" },
      code: "PERIOD_MISMATCH",
    },
  ])("returns 422 $code for $name", async ({ setup, incident, code }) => {
    const event = await createEvent();
    let etag = event.etag;
    for (const step of setup) {
      etag = String((await addIncident(event.id, step, etag)).headers["etag"]);
    }

    const response = await addIncident(event.id, incident, etag);

    expect(response.statusCode).toBe(422);
    expectProblem(response.json(), 422, code);
  });

  it("returns 400 for an unknown incident type", async () => {
    const event = await createEvent();

    const response = await addIncident(event.id, { type: "goal", occurredAt: AT }, event.etag);

    expect(response.statusCode).toBe(400);
    expectProblem(response.json(), 400, "VALIDATION_ERROR");
  });
});

describe("POST /events/:id/reschedule", () => {
  it("changes the start time and returns 200 with a new ETag", async () => {
    const event = await createEvent();

    const response = await rescheduleEvent(
      event.id,
      { startTime: "2025-12-24T18:00:00Z" },
      event.etag,
    );

    expect(response.statusCode).toBe(200);
    expect(response.headers["etag"]).toBe('"2"');
    expect(response.json()).toMatchObject({ startTime: "2025-12-24T18:00:00.000Z", version: 2 });
  });

  it("sets and then removes the venue", async () => {
    const event = await createEvent();

    const set = await rescheduleEvent(event.id, { venue: "Merkur Arena" }, event.etag);
    const removed = await rescheduleEvent(event.id, { venue: null }, String(set.headers["etag"]));

    expect(set.json()).toMatchObject({ venue: "Merkur Arena" });
    expect(removed.json()).toMatchObject({ venue: null, version: 3 });
  });

  it("returns 400 for an empty body", async () => {
    const event = await createEvent();

    const response = await rescheduleEvent(event.id, {}, event.etag);

    expect(response.statusCode).toBe(400);
    expectProblem(response.json(), 400, "VALIDATION_ERROR");
  });

  it("returns 422 RESCHEDULE_NOT_ALLOWED for a live event", async () => {
    const event = await createEvent();
    const live = await addIncident(event.id, started, event.etag);

    const response = await rescheduleEvent(
      event.id,
      { startTime: "2025-12-24T18:00:00Z" },
      String(live.headers["etag"]),
    );

    expect(response.statusCode).toBe(422);
    expectProblem(response.json(), 422, "RESCHEDULE_NOT_ALLOWED");
  });

  it("returns 409 DUPLICATE_EVENT when the new start time is taken", async () => {
    const takenTime = nextStartTime();
    const first = await createEvent(takenTime);
    const second = await createEvent();

    const response = await rescheduleEvent(second.id, { startTime: takenTime }, second.etag);

    expect(response.statusCode).toBe(409);
    expectProblem(response.json(), 409, "DUPLICATE_EVENT");
    expect(response.json()).toMatchObject({ existingEventId: first.id });
  });

  it("returns 428 without If-Match", async () => {
    const event = await createEvent();

    const response = await rescheduleEvent(event.id, { venue: "Arena" });

    expect(response.statusCode).toBe(428);
  });
});
