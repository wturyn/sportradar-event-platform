import type { FastifyError } from "fastify";
import { problem, sendProblem } from "./problem.js";
import type { AppInstance } from "./types.js";

const RETRY_AFTER_SECONDS = 5;

const CONNECTION_ERROR_CODES = new Set(["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "ENOTFOUND"]);

const errorCodeOf = (error: unknown): string | undefined =>
  error instanceof Error && "code" in error && typeof error.code === "string"
    ? error.code
    : undefined;

export const isDatabaseUnavailable = (error: unknown): boolean => {
  if (error instanceof AggregateError) {
    return error.errors.some(isDatabaseUnavailable);
  }
  const code = errorCodeOf(error);
  return (
    code !== undefined &&
    (CONNECTION_ERROR_CODES.has(code) || code.startsWith("08") || code.startsWith("57P"))
  );
};

const isClientError = (error: FastifyError): boolean =>
  error.statusCode !== undefined && error.statusCode >= 400 && error.statusCode < 500;

export const registerErrorHandling = (app: AppInstance): void => {
  app.setNotFoundHandler((request, reply) =>
    sendProblem(
      reply,
      problem(404, "ROUTE_NOT_FOUND", "Route not found", {
        detail: `${request.method} ${request.url} does not exist.`,
        instance: request.url,
      }),
    ),
  );

  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if (error.validation !== undefined) {
      return sendProblem(
        reply,
        problem(400, "VALIDATION_ERROR", "Validation error", {
          detail: "The request does not match the schema.",
          instance: request.url,
          errors: error.validation.map((issue) => ({
            path: `${error.validationContext ?? "request"}${issue.instancePath}`,
            message: issue.message ?? "is invalid",
          })),
        }),
      );
    }
    if (error.statusCode === 429) {
      return sendProblem(
        reply,
        problem(429, "RATE_LIMITED", "Too many requests", {
          detail: "The rate limit for this client is reached. Retry after the time in Retry-After.",
          instance: request.url,
        }),
      );
    }
    if (isClientError(error)) {
      return sendProblem(
        reply,
        problem(error.statusCode ?? 400, "VALIDATION_ERROR", "Invalid request", {
          detail: error.message,
          instance: request.url,
        }),
      );
    }
    if (isDatabaseUnavailable(error)) {
      request.log.error({ err: error }, "database unavailable");
      return sendProblem(
        reply.header("retry-after", String(RETRY_AFTER_SECONDS)),
        problem(503, "SERVICE_UNAVAILABLE", "Service unavailable", {
          detail: "The service cannot reach its database. Try again later.",
          instance: request.url,
        }),
      );
    }
    request.log.error({ err: error }, "unexpected error");
    return sendProblem(
      reply,
      problem(500, "INTERNAL_ERROR", "Internal error", { instance: request.url }),
    );
  });
};
