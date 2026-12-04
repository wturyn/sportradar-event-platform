import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { insertEvent, startApi, type TestApi } from "./support.js";

let api: TestApi;
let eventId: string;

beforeAll(async () => {
  api = await startApi({ rateLimitMax: 2 });
  eventId = await insertEvent(api.db, "live");
  await api.redisContainer.stop();
}, 120_000);

afterAll(async () => {
  await api.stop();
});

describe("when Redis is down", () => {
  it("reads single events from the database, fast", async () => {
    const started = performance.now();

    const response = await api.app.inject({ method: "GET", url: `/events/${eventId}` });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ id: eventId });
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it("lets requests through when the rate limiter cannot reach Redis", async () => {
    const statuses = [];
    for (let request = 0; request < 5; request += 1) {
      statuses.push(
        (await api.app.inject({ method: "GET", url: "/events?limit=1", remoteAddress: "10.0.1.1" }))
          .statusCode,
      );
    }

    expect(statuses).toEqual([200, 200, 200, 200, 200]);
  });
});
