import { EventDto, ProblemDetails } from "@sep/schemas";
import { Value } from "typebox/value";
import { v7 as uuidv7 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApi, type TestApi } from "./support/api.js";
import { FOOTBALL_LEAGUE, ICE_HOCKEY_LEAGUE, KAC, SALZBURG, STURM } from "./support/events.js";

let api: TestApi;

beforeAll(async () => {
  api = await startApi();
}, 120_000);

afterAll(async () => {
  await api.stop();
});

let hour = 0;

const createBody = (overrides: Record<string, unknown> = {}) => {
  hour += 1;
  return {
    sport: "football",
    homeCompetitorId: SALZBURG,
    awayCompetitorId: STURM,
    competitionId: FOOTBALL_LEAGUE,
    startTime: new Date(Date.UTC(2025, 6, 1, hour)).toISOString().replace("Z", "+00:00"),
    venue: "Red Bull Arena",
    ...overrides,
  };
};

const post = (payload: object) => api.app.inject({ method: "POST", url: "/events", payload });

const expectProblem = (body: unknown, status: number, code: string) => {
  expect(Value.Check(ProblemDetails, body)).toBe(true);
  expect(body).toMatchObject({ status, code });
};

describe("POST /events", () => {
  it("creates a scheduled event and returns 201 with the event and its ETag", async () => {
    const body = createBody();

    const response = await post(body);

    expect(response.statusCode).toBe(201);
    expect(response.headers["etag"]).toBe('"1"');
    const event: unknown = response.json();
    expect(Value.Check(EventDto, event)).toBe(true);
    expect(event).toMatchObject({
      sport: "football",
      status: "scheduled",
      startTime: new Date(body.startTime).toISOString(),
      venue: "Red Bull Arena",
      competition: { id: FOOTBALL_LEAGUE, name: "Football League" },
      homeCompetitor: { id: SALZBURG, name: "Salzburg" },
      awayCompetitor: { id: STURM, name: "Sturm" },
      score: { home: 0, away: 0 },
      periods: [],
      live: null,
      version: 1,
    });
  });

  it("stores the start time in UTC", async () => {
    const response = await post(createBody({ startTime: "2025-07-18T18:30:00+02:00" }));

    expect(response.json()).toMatchObject({ startTime: "2025-07-18T16:30:00.000Z" });
  });

  it("creates a friendly event with no competition and no venue", async () => {
    const { competitionId: _competition, venue: _venue, ...body } = createBody();

    const response = await post(body);

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ competition: null, venue: null });
  });

  it("returns 409 DUPLICATE_EVENT with the id of the existing event", async () => {
    const body = createBody();
    const first = await post(body);

    const second = await post(body);

    expect(second.statusCode).toBe(409);
    expectProblem(second.json(), 409, "DUPLICATE_EVENT");
    expect(second.json()).toMatchObject({ existingEventId: first.json<{ id: string }>().id });
  });

  it.each([
    {
      name: "an unknown competitor",
      overrides: { homeCompetitorId: uuidv7() },
      field: "homeCompetitorId",
    },
    {
      name: "a competitor from another sport",
      overrides: { awayCompetitorId: KAC },
      field: "awayCompetitorId",
    },
    {
      name: "a competition from another sport",
      overrides: { competitionId: ICE_HOCKEY_LEAGUE },
      field: "competitionId",
    },
  ])("returns 422 UNKNOWN_REFERENCE for $name", async ({ overrides, field }) => {
    const response = await post(createBody(overrides));

    expect(response.statusCode).toBe(422);
    expectProblem(response.json(), 422, "UNKNOWN_REFERENCE");
    expect(response.json()).toMatchObject({ field });
  });

  it("returns 422 SAME_COMPETITORS", async () => {
    const response = await post(createBody({ awayCompetitorId: SALZBURG }));

    expect(response.statusCode).toBe(422);
    expectProblem(response.json(), 422, "SAME_COMPETITORS");
  });

  it.each([
    { name: "a time without offset", overrides: { startTime: "2025-07-18T18:30:00" } },
    { name: "an unknown sport", overrides: { sport: "tennis" } },
    { name: "a venue with spaces around it", overrides: { venue: " Arena " } },
    { name: "an unknown field", overrides: { status: "live" } },
  ])("returns 400 VALIDATION_ERROR for $name", async ({ overrides }) => {
    const response = await post(createBody(overrides));

    expect(response.statusCode).toBe(400);
    expectProblem(response.json(), 400, "VALIDATION_ERROR");
  });
});

describe("GET /events/:id", () => {
  it("returns the event and its ETag", async () => {
    const created = await post(createBody());
    const { id } = created.json<{ id: string }>();

    const response = await api.app.inject({ method: "GET", url: `/events/${id}` });

    expect(response.statusCode).toBe(200);
    expect(response.headers["etag"]).toBe('"1"');
    expect(response.json()).toEqual(created.json());
  });

  it("returns 404 EVENT_NOT_FOUND for an unknown id", async () => {
    const response = await api.app.inject({ method: "GET", url: `/events/${uuidv7()}` });

    expect(response.statusCode).toBe(404);
    expectProblem(response.json(), 404, "EVENT_NOT_FOUND");
  });

  it("returns 400 VALIDATION_ERROR for an id that is not a UUID", async () => {
    const response = await api.app.inject({ method: "GET", url: "/events/salzburg" });

    expect(response.statusCode).toBe(400);
    expectProblem(response.json(), 400, "VALIDATION_ERROR");
  });
});
