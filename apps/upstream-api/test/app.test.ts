import { createDatabase } from "@sep/db";
import { eventId, incidentId, orThrow } from "@sep/domain";
import { ProblemDetails } from "@sep/schemas";
import { Type } from "typebox";
import { Value } from "typebox/value";
import { v7 as uuidv7 } from "uuid";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { buildApp, type AppDependencies } from "../src/app.js";
import { createEventRepository } from "../src/events/event-repository.js";
import type { AppInstance } from "../src/http/types.js";

const unusedDb = createDatabase({ connectionString: "postgres://unused@127.0.0.1:1/unused" });

afterAll(async () => {
  await unusedDb.destroy();
});

const healthy: AppDependencies = {
  checkDatabase: () => Promise.resolve(),
  isShuttingDown: () => false,
  db: unusedDb,
  repository: createEventRepository(unusedDb),
  newEventId: () => orThrow(eventId(uuidv7())),
  newIncidentId: () => orThrow(incidentId(uuidv7())),
};

const connectionRefused = () =>
  Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:5432"), { code: "ECONNREFUSED" });

let app: AppInstance | undefined;

const start = async (deps: AppDependencies = healthy, setup?: (instance: AppInstance) => void) => {
  app = buildApp(deps, { logger: false });
  setup?.(app);
  await app.ready();
  return app;
};

afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe("health", () => {
  it("live returns 200 with no dependency check", async () => {
    const instance = await start({
      ...healthy,
      checkDatabase: () => Promise.reject(connectionRefused()),
    });

    const response = await instance.inject({ method: "GET", url: "/health/live" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
  });

  it("ready returns 200 when the database responds", async () => {
    const instance = await start();

    const response = await instance.inject({ method: "GET", url: "/health/ready" });

    expect(response.statusCode).toBe(200);
  });

  it("ready returns 503 when the database does not respond", async () => {
    const instance = await start({
      ...healthy,
      checkDatabase: () => Promise.reject(connectionRefused()),
    });

    const response = await instance.inject({ method: "GET", url: "/health/ready" });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ status: "database_unavailable" });
  });

  it("ready returns 503 during shutdown", async () => {
    const instance = await start({ ...healthy, isShuttingDown: () => true });

    const response = await instance.inject({ method: "GET", url: "/health/ready" });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ status: "shutting_down" });
  });
});

describe("request id", () => {
  it("generates a request id", async () => {
    const instance = await start();

    const response = await instance.inject({ method: "GET", url: "/health/live" });

    expect(response.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("keeps the request id from the client", async () => {
    const instance = await start();

    const response = await instance.inject({
      method: "GET",
      url: "/health/live",
      headers: { "x-request-id": "trace-123" },
    });

    expect(response.headers["x-request-id"]).toBe("trace-123");
  });
});

const withTestRoutes = (instance: AppInstance) => {
  instance.post(
    "/test/validated",
    {
      schema: {
        body: Type.Object(
          { name: Type.String({ minLength: 1 }), count: Type.Integer() },
          { additionalProperties: false },
        ),
      },
    },
    () => ({ ok: true }),
  );
  instance.get("/test/bug", () => {
    throw new Error("secret internal detail");
  });
  instance.get("/test/database-down", () => {
    throw connectionRefused();
  });
};

const expectProblem = (body: unknown, status: number, code: string) => {
  expect(Value.Check(ProblemDetails, body)).toBe(true);
  expect(body).toMatchObject({ status, code });
};

describe("errors as Problem Details", () => {
  it("returns 404 ROUTE_NOT_FOUND for an unknown route", async () => {
    const instance = await start();

    const response = await instance.inject({ method: "GET", url: "/nothing-here" });

    expect(response.statusCode).toBe(404);
    expect(response.headers["content-type"]).toContain("application/problem+json");
    expectProblem(response.json(), 404, "ROUTE_NOT_FOUND");
  });

  it("returns 400 VALIDATION_ERROR with one entry for each wrong field", async () => {
    const instance = await start(healthy, withTestRoutes);

    const response = await instance.inject({
      method: "POST",
      url: "/test/validated",
      payload: { name: "", count: "many" },
    });

    expect(response.statusCode).toBe(400);
    expectProblem(response.json(), 400, "VALIDATION_ERROR");
    expect(response.json()).toMatchObject({
      errors: [
        { path: "body/name", message: expect.any(String) },
        { path: "body/count", message: expect.any(String) },
      ],
    });
  });

  it("rejects an unknown field and does not remove it silently", async () => {
    const instance = await start(healthy, withTestRoutes);

    const response = await instance.inject({
      method: "POST",
      url: "/test/validated",
      payload: { name: "x", count: 1, status: "live" },
    });

    expect(response.statusCode).toBe(400);
    expectProblem(response.json(), 400, "VALIDATION_ERROR");
  });

  it("returns 400 for a body that is not JSON", async () => {
    const instance = await start(healthy, withTestRoutes);

    const response = await instance.inject({
      method: "POST",
      url: "/test/validated",
      headers: { "content-type": "application/json" },
      payload: "{not json",
    });

    expect(response.statusCode).toBe(400);
    expectProblem(response.json(), 400, "VALIDATION_ERROR");
  });

  it("returns 500 INTERNAL_ERROR with no internal details", async () => {
    const instance = await start(healthy, withTestRoutes);

    const response = await instance.inject({ method: "GET", url: "/test/bug" });

    expect(response.statusCode).toBe(500);
    expectProblem(response.json(), 500, "INTERNAL_ERROR");
    expect(response.body).not.toContain("secret internal detail");
  });

  it("returns 503 SERVICE_UNAVAILABLE with Retry-After when the database is down", async () => {
    const instance = await start(healthy, withTestRoutes);

    const response = await instance.inject({ method: "GET", url: "/test/database-down" });

    expect(response.statusCode).toBe(503);
    expect(response.headers["retry-after"]).toBe("5");
    expectProblem(response.json(), 503, "SERVICE_UNAVAILABLE");
  });
});
