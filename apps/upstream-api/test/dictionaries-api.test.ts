import { DEMO_COMPETITIONS, DEMO_COMPETITORS } from "@sep/db";
import { CompetitionList, CompetitorList } from "@sep/schemas";
import { Value } from "typebox/value";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApi, type TestApi } from "./support/api.js";

let api: TestApi;

beforeAll(async () => {
  api = await startApi();
}, 120_000);

afterAll(async () => {
  await api.stop();
});

const bySportThenName = (a: { sport: string; name: string }, b: { sport: string; name: string }) =>
  a.sport.localeCompare(b.sport) || a.name.localeCompare(b.name);

describe("GET /competitors", () => {
  it("returns all competitors sorted by sport and name", async () => {
    const response = await api.app.inject({ method: "GET", url: "/competitors" });

    expect(response.statusCode).toBe(200);
    expect(Value.Check(CompetitorList, response.json())).toBe(true);
    expect(response.json()).toEqual({ items: DEMO_COMPETITORS.toSorted(bySportThenName) });
  });
});

describe("GET /competitions", () => {
  it("returns all competitions sorted by sport and name", async () => {
    const response = await api.app.inject({ method: "GET", url: "/competitions" });

    expect(response.statusCode).toBe(200);
    expect(Value.Check(CompetitionList, response.json())).toBe(true);
    expect(response.json()).toEqual({ items: DEMO_COMPETITIONS.toSorted(bySportThenName) });
  });
});
