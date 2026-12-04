import { ProblemDetails } from "@sep/schemas";
import { Value } from "typebox/value";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApi, type TestApi } from "./support.js";

const LIMIT = 3;

let api: TestApi;

beforeAll(async () => {
  api = await startApi({ rateLimitMax: LIMIT });
}, 120_000);

afterAll(async () => {
  await api.stop();
});

const listFrom = (ip: string, app = api.app) =>
  app.inject({ method: "GET", url: "/events?limit=1", remoteAddress: ip });

describe("rate limit", () => {
  it("returns 429 RATE_LIMITED with Retry-After after the limit", async () => {
    const statuses: number[] = [];
    for (let request = 0; request < LIMIT; request += 1) {
      statuses.push((await listFrom("10.0.0.1")).statusCode);
    }

    const limited = await listFrom("10.0.0.1");

    expect(statuses).toEqual([200, 200, 200]);
    expect(limited.statusCode).toBe(429);
    expect(limited.headers["retry-after"]).toBeDefined();
    expect(Value.Check(ProblemDetails, limited.json())).toBe(true);
    expect(limited.json()).toMatchObject({ code: "RATE_LIMITED", status: 429 });
  });

  it("counts each client IP separately", async () => {
    for (let request = 0; request < LIMIT; request += 1) {
      await listFrom("10.0.0.2");
    }

    expect((await listFrom("10.0.0.3")).statusCode).toBe(200);
  });

  it("shares one counter between instances through Redis", async () => {
    const second = await api.buildInstance();
    await listFrom("10.0.0.4", api.app);
    await listFrom("10.0.0.4", second);
    await listFrom("10.0.0.4", api.app);

    expect((await listFrom("10.0.0.4", second)).statusCode).toBe(429);
  });

  it("does not limit the health endpoints", async () => {
    const statuses = await Promise.all(
      Array.from({ length: LIMIT + 2 }, () =>
        api.app.inject({ method: "GET", url: "/health/live", remoteAddress: "10.0.0.5" }),
      ),
    );

    expect(statuses.every((response) => response.statusCode === 200)).toBe(true);
  });
});
