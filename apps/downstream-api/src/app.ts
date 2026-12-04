import {
  createServer,
  registerHealthRoutes,
  registerOpenApi,
  type AppInstance,
  type HealthDependencies,
  type ServerOptions,
} from "@sep/http";
import { registerEventRoutes, type EventDependencies } from "./events/routes.js";

export type AppDependencies = HealthDependencies & EventDependencies;

export const OPENAPI_INFO = {
  title: "Sports Event Platform: downstream API",
  version: "1.0.0",
  description: [
    "Read API for consumers (web, mobile, internal services): single events and filtered lists.",
    "",
    "HTTP caching: every event response has an `ETag` header (the event version) and `Cache-Control`.",
    "Send the ETag as `If-None-Match` to get `304 Not Modified` while the event has not changed.",
    "",
    "Errors use RFC 9457 Problem Details (`application/problem+json`) with a stable `code`.",
  ].join("\n"),
  tags: [
    { name: "events", description: "Read events" },
    { name: "health", description: "Liveness and readiness" },
  ],
};

export const buildApp = (deps: AppDependencies, options: ServerOptions): AppInstance => {
  const app = createServer(options);
  registerOpenApi(app, OPENAPI_INFO);
  void app.register(async (routes) => {
    registerHealthRoutes(routes, deps);
    registerEventRoutes(routes, deps);
  });
  return app;
};
