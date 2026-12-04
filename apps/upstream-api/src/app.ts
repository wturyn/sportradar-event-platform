import {
  createServer,
  registerHealthRoutes,
  registerOpenApi,
  type AppInstance,
  type HealthDependencies,
  type ServerOptions,
} from "@sep/http";
import { registerDictionaryRoutes } from "./dictionaries/routes.js";
import { registerEventRoutes, type EventDependencies } from "./events/routes.js";

export type AppDependencies = HealthDependencies & EventDependencies;

export const OPENAPI_INFO = {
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
  tags: [
    { name: "events", description: "Create and read events" },
    { name: "commands", description: "Change an existing event (needs If-Match)" },
    { name: "dictionaries", description: "Competitors and competitions to use in events" },
    { name: "health", description: "Liveness and readiness" },
  ],
};

export const buildApp = (deps: AppDependencies, options: ServerOptions): AppInstance => {
  const app = createServer(options);
  registerOpenApi(app, OPENAPI_INFO);
  void app.register(async (routes) => {
    registerHealthRoutes(routes, deps);
    registerEventRoutes(routes, deps);
    registerDictionaryRoutes(routes, deps);
  });
  return app;
};
