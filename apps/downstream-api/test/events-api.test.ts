import { readFile } from "node:fs/promises";
import { EventDto, EventPage, ProblemDetails } from "@sep/schemas";
import { Value } from "typebox/value";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildOpenApiDocument } from "../src/openapi-document.js";
import { insertEvent, startApi, type TestApi } from "./support.js";

let api: TestApi;

beforeAll(async () => {
  api = await startApi();
}, 120_000);

afterAll(async () => {
  await api.stop();
});

const get = (url: string, headers: Record<string, string> = {}) =>
  api.app.inject({ method: "GET", url, headers });

describe("GET /events/:id", () => {
  it.each([
    { status: "scheduled", maxAge: 30 },
    { status: "live", maxAge: 2 },
    { status: "finished", maxAge: 3600 },
  ] as const)(
    "returns a $status event with ETag and max-age=$maxAge",
    async ({ status, maxAge }) => {
      const id = await insertEvent(api.db, status, 4);

      const response = await get(`/events/${id}`);

      expect(response.statusCode).toBe(200);
      expect(Value.Check(EventDto, response.json())).toBe(true);
      expect(response.headers["etag"]).toBe('"4"');
      expect(response.headers["cache-control"]).toBe(`public, max-age=${maxAge}`);
    },
  );

  it.each(['"4"', 'W/"4"', '"3", "4"', "*"])(
    "returns 304 with no body for If-None-Match %s",
    async (ifNoneMatch) => {
      const id = await insertEvent(api.db, "live", 4);

      const response = await get(`/events/${id}`, { "if-none-match": ifNoneMatch });

      expect(response.statusCode).toBe(304);
      expect(response.body).toBe("");
      expect(response.headers["content-length"] ?? "0").toBe("0");
      expect(response.headers["etag"]).toBe('"4"');
      expect(response.headers["cache-control"]).toBe("public, max-age=2");
    },
  );

  it("returns 200 when the event changed after the client read it", async () => {
    const id = await insertEvent(api.db, "live", 5);

    const response = await get(`/events/${id}`, { "if-none-match": '"4"' });

    expect(response.statusCode).toBe(200);
    expect(response.headers["etag"]).toBe('"5"');
  });

  it("returns 404 EVENT_NOT_FOUND for an unknown event", async () => {
    const response = await get("/events/01900000-0000-7000-8000-00000000dead");

    expect(response.statusCode).toBe(404);
    expect(Value.Check(ProblemDetails, response.json())).toBe(true);
    expect(response.json()).toMatchObject({ code: "EVENT_NOT_FOUND" });
  });
});

describe("GET /events", () => {
  it("returns a page with a short Cache-Control", async () => {
    await insertEvent(api.db, "scheduled");

    const response = await get("/events?sport=football&limit=2");

    expect(response.statusCode).toBe(200);
    expect(Value.Check(EventPage, response.json())).toBe(true);
    expect(response.headers["cache-control"]).toBe("public, max-age=5");
  });

  it("returns 400 VALIDATION_ERROR for an invalid cursor", async () => {
    const response = await get("/events?cursor=abc");

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: "VALIDATION_ERROR", field: "cursor" });
  });
});

describe("OpenAPI", () => {
  it("serves only read routes", async () => {
    const spec = (await get("/docs/json")).json<{
      paths: Record<string, Record<string, unknown>>;
    }>();

    expect(
      Object.entries(spec.paths).flatMap(([path, methods]) =>
        Object.keys(methods).map((method) => `${method} ${path}`),
      ),
    ).toEqual(["get /health/live", "get /health/ready", "get /events", "get /events/{id}"]);
  });

  it("matches the exported openapi.json (run pnpm openapi:export after a change)", async () => {
    const exported: unknown = JSON.parse(
      await readFile(new URL("../openapi.json", import.meta.url), "utf8"),
    );

    expect(exported).toEqual(await buildOpenApiDocument());
  });
});
