import type { AppInstance } from "./types.js";

export type HealthDependencies = {
  readonly checkDatabase: () => Promise<void>;
  readonly isShuttingDown: () => boolean;
};

export const registerHealthRoutes = (app: AppInstance, deps: HealthDependencies): void => {
  app.get("/health/live", () => ({ status: "ok" }));

  app.get("/health/ready", async (request, reply) => {
    if (deps.isShuttingDown()) {
      return reply.code(503).send({ status: "shutting_down" });
    }
    try {
      await deps.checkDatabase();
      return { status: "ok" };
    } catch (error) {
      request.log.warn({ err: error }, "readiness check failed");
      return reply.code(503).send({ status: "database_unavailable" });
    }
  });
};
