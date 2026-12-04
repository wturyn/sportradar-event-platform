import { afterEach, describe, expect, it } from "vitest";
import {
  createServer,
  registerHealthRoutes,
  type AppInstance,
  type HealthDependencies,
} from "../src/index.js";

type LogLine = { readonly msg?: string; readonly req?: { readonly url?: string } };

let app: AppInstance | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

const start = async (deps: HealthDependencies) => {
  const lines: LogLine[] = [];
  app = createServer({
    logger: {
      level: "info",
      stream: {
        write: (line: string) => {
          lines.push(JSON.parse(line));
        },
      },
    },
  });
  registerHealthRoutes(app, deps);
  app.get("/ping", () => ({ ok: true }));
  await app.ready();
  return { instance: app, lines };
};

const healthy: HealthDependencies = {
  checkDatabase: () => Promise.resolve(),
  isShuttingDown: () => false,
};

describe("request logging", () => {
  it("logs normal requests with the request id", async () => {
    const { instance, lines } = await start(healthy);

    await instance.inject({ method: "GET", url: "/ping", headers: { "x-request-id": "trace-1" } });

    expect(lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          msg: "incoming request",
          reqId: "trace-1",
          req: expect.objectContaining({ url: "/ping" }),
        }),
        expect.objectContaining({ msg: "request completed", reqId: "trace-1" }),
      ]),
    );
  });

  it("does not log requests to the health endpoints", async () => {
    const { instance, lines } = await start(healthy);

    await instance.inject({ method: "GET", url: "/health/live" });
    await instance.inject({ method: "GET", url: "/health/ready" });

    expect(lines).toEqual([]);
  });

  it("still logs a failed readiness check", async () => {
    const { instance, lines } = await start({
      ...healthy,
      checkDatabase: () => Promise.reject(new Error("connection refused")),
    });

    const response = await instance.inject({ method: "GET", url: "/health/ready" });

    expect(response.statusCode).toBe(503);
    expect(lines.map((line) => line.msg)).toEqual(["readiness check failed"]);
  });
});
