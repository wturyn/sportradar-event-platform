import { EventPage, ProblemDetails } from "@sep/schemas";
import { Value } from "typebox/value";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApi, type TestApi } from "./support/api.js";
import { RAPID, SALZBURG, STURM } from "./support/events.js";

let api: TestApi;
const createdIds: string[] = [];

beforeAll(async () => {
  api = await startApi();
  for (const [day, away] of [
    [1, STURM],
    [2, RAPID],
    [3, STURM],
  ] as const) {
    const response = await api.app.inject({
      method: "POST",
      url: "/events",
      payload: {
        sport: "football",
        homeCompetitorId: SALZBURG,
        awayCompetitorId: away,
        startTime: new Date(Date.UTC(2025, 9, day, 18)).toISOString(),
      },
    });
    createdIds.push(response.json<{ id: string }>().id);
  }
}, 120_000);

afterAll(async () => {
  await api.stop();
});

const list = (query: string) => api.app.inject({ method: "GET", url: `/events${query}` });

describe("GET /events", () => {
  it("returns a page that matches the EventPage schema", async () => {
    const response = await list("?sport=football&limit=2");

    expect(response.statusCode).toBe(200);
    const page: unknown = response.json();
    expect(Value.Check(EventPage, page)).toBe(true);
    expect(page).toMatchObject({
      items: [{ id: createdIds[0] }, { id: createdIds[1] }],
      nextCursor: expect.any(String),
    });
  });

  it("follows nextCursor to the last page", async () => {
    const first = await list("?limit=2");
    const cursor = first.json<{ nextCursor: string }>().nextCursor;

    const second = await list(`?limit=2&cursor=${cursor}`);

    expect(second.json()).toMatchObject({ items: [{ id: createdIds[2] }], nextCursor: null });
  });

  it("sorts newest first with order=desc", async () => {
    const response = await list("?order=desc");

    expect(response.json<{ items: { id: string }[] }>().items.map((item) => item.id)).toEqual(
      createdIds.toReversed(),
    );
  });

  it.each([
    { name: "an invalid cursor", query: "?cursor=abc" },
    { name: "a limit over 100", query: "?limit=101" },
    { name: "an unknown filter", query: "?team=x" },
    { name: "a time without offset", query: "?from=2025-10-01" },
  ])("returns 400 VALIDATION_ERROR for $name", async ({ query }) => {
    const response = await list(query);

    expect(response.statusCode).toBe(400);
    expect(Value.Check(ProblemDetails, response.json())).toBe(true);
    expect(response.json()).toMatchObject({ code: "VALIDATION_ERROR" });
  });
});
