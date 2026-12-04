import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cacheKeyOf } from "../src/cache/event-cache.js";
import { insertEvent, startApi, type TestApi } from "./support.js";

let api: TestApi;

beforeAll(async () => {
  api = await startApi();
}, 120_000);

afterAll(async () => {
  await api.stop();
});

const get = (id: string) => api.app.inject({ method: "GET", url: `/events/${id}` });

describe("Redis cache for single events", () => {
  it("serves the second read from Redis, not from the database", async () => {
    const id = await insertEvent(api.db, "scheduled");
    const callsBefore = api.databaseCalls();

    const first = await get(id);
    await api.db
      .updateTable("events")
      .set({ venue: "Changed in the database" })
      .where("id", "=", id)
      .execute();
    const second = await get(id);

    expect(api.databaseCalls() - callsBefore).toBe(1);
    expect(second.json()).toEqual(first.json());
    expect(second.json()).toMatchObject({ venue: null });
  });

  it.each([
    { status: "live", min: 1, max: 2 },
    { status: "scheduled", min: 3, max: 30 },
    { status: "finished", min: 31, max: 3600 },
  ] as const)(
    "stores a $status event with a TTL of at most $max s",
    async ({ status, min, max }) => {
      const id = await insertEvent(api.db, status);

      await get(id);
      const ttl = await api.redis.ttl(cacheKeyOf(id));

      expect(ttl).toBeGreaterThanOrEqual(min);
      expect(ttl).toBeLessThanOrEqual(max);
    },
  );

  it("does not cache a 404", async () => {
    const id = "01900000-0000-7000-8000-00000000beef";

    const response = await get(id);

    expect(response.statusCode).toBe(404);
    expect(await api.redis.exists(cacheKeyOf(id))).toBe(0);
  });

  it("ignores a broken cache entry and reads the database", async () => {
    const id = await insertEvent(api.db, "scheduled");
    await api.redis.set(cacheKeyOf(id), "{not json", "EX", 30);

    const response = await get(id);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ id });
  });

  it("sends 100 parallel requests for a cold key to the database only once", async () => {
    const id = await insertEvent(api.db, "live");
    const callsBefore = api.databaseCalls();

    const responses = await Promise.all(Array.from({ length: 100 }, () => get(id)));

    expect(responses.every((response) => response.statusCode === 200)).toBe(true);
    expect(api.databaseCalls() - callsBefore).toBe(1);
  });
});
