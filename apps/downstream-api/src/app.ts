import rateLimit from "@fastify/rate-limit";
import {
  createServer,
  DOCS_PATH,
  registerHealthRoutes,
  registerOpenApi,
  type AppInstance,
  type HealthDependencies,
  type ServerOptions,
} from "@sep/http";
import type { Redis } from "ioredis";
import { registerEventRoutes, type EventDependencies } from "./events/routes.js";

export type RateLimitOptions = {
  readonly redis: Redis | undefined;
  readonly max: number;
  readonly timeWindowMs: number;
};

export type AppDependencies = HealthDependencies &
  EventDependencies & {
    readonly rateLimit: RateLimitOptions;
  };

export const OPENAPI_INFO = {
  title: "Sports Event Platform: downstream API",
  version: "1.0.0",
  description: [
    "Read API for consumers (web, mobile, internal services): single events and filtered lists.",
    "",
    "HTTP caching: every event response has an `ETag` header (the event version) and `Cache-Control`.",
    "Send the ETag as `If-None-Match` to get `304 Not Modified` while the event has not changed.",
    "",
    "Rate limit: each client IP has a limit for each time window, shared by all instances.",
    "Over the limit, the response is `429` with `Retry-After`.",
    "",
    "Errors use RFC 9457 Problem Details (`application/problem+json`) with a stable `code`.",
  ].join("\n"),
  tags: [
    { name: "events", description: "Read events" },
    { name: "health", description: "Liveness and readiness" },
  ],
};

const isExempt = (url: string): boolean => url.startsWith("/health") || url.startsWith(DOCS_PATH);

export const buildApp = (deps: AppDependencies, options: ServerOptions): AppInstance => {
  const app = createServer(options);
  registerOpenApi(app, OPENAPI_INFO);
  void app.register(rateLimit, {
    global: true,
    max: deps.rateLimit.max,
    timeWindow: deps.rateLimit.timeWindowMs,
    redis: deps.rateLimit.redis,
    nameSpace: "sep:rate-limit:",
    skipOnError: true,
    allowList: (request) => isExempt(request.url),
  });
  void app.register(async (routes) => {
    registerHealthRoutes(routes, deps);
    registerEventRoutes(routes, deps);
  });
  return app;
};
