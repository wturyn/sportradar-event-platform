import { randomUUID } from "node:crypto";
import type { TypeBoxTypeProvider } from "@fastify/type-provider-typebox";
import Fastify from "fastify";
import type { ServerConfig } from "./config.js";
import { registerErrorHandling } from "./error-handler.js";
import type { AppInstance, LoggerOptions } from "./types.js";

export type ServerOptions = {
  readonly logger: LoggerOptions;
  readonly trustProxy?: boolean;
};

export const createServer = (options: ServerOptions): AppInstance => {
  const app = Fastify({
    logger: options.logger,
    trustProxy: options.trustProxy ?? false,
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
  return app;
};

export const loggerOptions = (
  config: Pick<ServerConfig, "LOG_LEVEL" | "LOG_FORMAT">,
): LoggerOptions =>
  config.LOG_FORMAT === "pretty"
    ? { level: config.LOG_LEVEL, transport: { target: "pino-pretty" } }
    : { level: config.LOG_LEVEL };
