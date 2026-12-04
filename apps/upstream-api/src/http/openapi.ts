import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type { AppInstance } from "./types.js";

export const DOCS_PATH = "/docs";

export const registerOpenApi = (app: AppInstance): void => {
  void app.register(swagger, {
    openapi: {
      openapi: "3.1.0",
      info: {
        title: "Sports Event Platform: upstream API",
        version: "1.0.0",
        description: [
          "Write API for operators and integrations: create events, add incidents, reschedule.",
          "",
          "Optimistic locking: every event response has an `ETag` header with the event version.",
          "Commands on an existing event need the `If-Match` header with that value.",
          "A different version gives `412`, a missing header gives `428`.",
          "",
          "Errors use RFC 9457 Problem Details (`application/problem+json`) with a stable `code`.",
        ].join("\n"),
      },
      tags: [
        { name: "events", description: "Create and read events" },
        { name: "commands", description: "Change an existing event (needs If-Match)" },
        { name: "health", description: "Liveness and readiness" },
      ],
    },
  });
  void app.register(swaggerUi, { routePrefix: DOCS_PATH });
};
