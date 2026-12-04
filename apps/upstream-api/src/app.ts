import { randomUUID } from "node:crypto";
import type { TypeBoxTypeProvider } from "@fastify/type-provider-typebox";
import Fastify from "fastify";
import { registerEventRoutes, type EventDependencies } from "./events/routes.js";
import { registerErrorHandling } from "./http/error-handler.js";
import { registerHealthRoutes, type HealthDependencies } from "./http/health.js";
import { registerOpenApi } from "./http/openapi.js";
import type { AppInstance, LoggerOptions } from "./http/types.js";

export type AppDependencies = HealthDependencies & EventDependencies;

export type AppOptions = {
  readonly logger: LoggerOptions;
};

export const buildApp = (deps: AppDependencies, options: AppOptions): AppInstance => {
  const app = Fastify({
    logger: options.logger,
    requestIdHeader: "x-request-id",
    genReqId: () => randomUUID(),
    ajv: {
      customOptions: {
        removeAdditional: false,
        coerceTypes: "array",
        useDefaults: true,
        allErrors: true,
      },
    },
  }).withTypeProvider<TypeBoxTypeProvider>();

  app.addHook("onSend", async (request, reply) => {
    reply.header("x-request-id", request.id);
  });

  registerErrorHandling(app);
  registerOpenApi(app);
  void app.register(async (routes) => {
    registerHealthRoutes(routes, deps);
    registerEventRoutes(routes, deps);
  });

  return app;
};
