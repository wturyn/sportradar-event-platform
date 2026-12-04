import { readFile } from "node:fs/promises";
import { createDatabase } from "@sep/db";
import { eventId, incidentId, orThrow } from "@sep/domain";
import { Type, type Static } from "typebox";
import { Value } from "typebox/value";
import { v7 as uuidv7 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createEventRepository } from "../src/events/event-repository.js";
import type { AppInstance } from "@sep/http";
import { buildOpenApiDocument } from "../src/openapi-document.js";

const Operation = Type.Object({
  tags: Type.Array(Type.String()),
  summary: Type.String(),
  parameters: Type.Optional(
    Type.Array(
      Type.Object({
        in: Type.String(),
        name: Type.String(),
        required: Type.Optional(Type.Boolean()),
      }),
    ),
  ),
  requestBody: Type.Optional(Type.Unknown()),
  responses: Type.Record(Type.String(), Type.Unknown()),
});

const OpenApiDocument = Type.Object({
  openapi: Type.String(),
  info: Type.Object({ title: Type.String() }),
  paths: Type.Record(Type.String(), Type.Record(Type.String(), Operation)),
});

const unusedDb = createDatabase({ connectionString: "postgres://unused@127.0.0.1:1/unused" });
let app: AppInstance;
let spec: Static<typeof OpenApiDocument>;

beforeAll(async () => {
  app = buildApp(
    {
      checkDatabase: () => Promise.resolve(),
      isShuttingDown: () => false,
      db: unusedDb,
      repository: createEventRepository(unusedDb),
      newEventId: () => orThrow(eventId(uuidv7())),
      newIncidentId: () => orThrow(incidentId(uuidv7())),
    },
    { logger: false },
  );
  await app.ready();
  const body: unknown = (await app.inject({ method: "GET", url: "/docs/json" })).json();
  if (!Value.Check(OpenApiDocument, body)) {
    throw new Error("The OpenAPI document does not have the expected shape");
  }
  spec = body;
});

afterAll(async () => {
  await app.close();
  await unusedDb.destroy();
});

const operation = (path: string, method: string) => {
  const found = spec.paths[path]?.[method];
  if (found === undefined) {
    throw new Error(`${method} ${path} is not in the spec`);
  }
  return found;
};

describe("OpenAPI document", () => {
  it("is OpenAPI 3.1 with every route", () => {
    expect(spec.openapi).toBe("3.1.0");
    expect(
      Object.entries(spec.paths).flatMap(([path, methods]) =>
        Object.keys(methods).map((method) => `${method} ${path}`),
      ),
    ).toEqual(
      expect.arrayContaining([
        "get /health/live",
        "get /health/ready",
        "post /events",
        "get /events",
        "get /events/{id}",
        "post /events/{id}/incidents",
        "post /events/{id}/reschedule",
        "get /competitors",
        "get /competitions",
      ]),
    );
  });

  it.each([
    ["/events/{id}/incidents", "post"],
    ["/events/{id}/reschedule", "post"],
  ])("documents If-Match and the locking responses for %s", (path, method) => {
    const command = operation(path, method);

    expect(command.tags).toEqual(["commands"]);
    expect(command.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ in: "header", name: "if-match" }),
        expect.objectContaining({ in: "path", name: "id", required: true }),
      ]),
    );
    expect(Object.keys(command.responses)).toEqual(
      expect.arrayContaining(["400", "404", "409", "412", "422", "428"]),
    );
  });

  it("documents the five incident types in the request body", () => {
    expect(JSON.stringify(operation("/events/{id}/incidents", "post").requestBody)).toEqual(
      expect.stringMatching(
        /event_started.*points_scored.*period_started.*period_ended.*event_ended/s,
      ),
    );
  });

  it("documents the list filters as query parameters", () => {
    expect(
      (operation("/events", "get").parameters ?? [])
        .filter((parameter) => parameter.in === "query")
        .map((parameter) => parameter.name),
    ).toEqual(
      expect.arrayContaining([
        "sport",
        "status",
        "from",
        "to",
        "competitorId",
        "competitionId",
        "order",
        "limit",
        "cursor",
      ]),
    );
  });

  it("serves Swagger UI", async () => {
    const response = await app.inject({ method: "GET", url: "/docs" });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("text/html");
  });

  it("matches the exported openapi.json (run pnpm openapi:export after a change)", async () => {
    const exported: unknown = JSON.parse(
      await readFile(new URL("../openapi.json", import.meta.url), "utf8"),
    );

    expect(exported).toEqual(await buildOpenApiDocument());
  });
});
