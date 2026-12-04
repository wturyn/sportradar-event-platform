import { describe, expect, it } from "vitest";
import { ConfigError } from "@sep/http";
import { loadConfig } from "../src/config.js";

const DATABASE_URL = "postgres://sep:sep@localhost:5432/sep";

describe("loadConfig", () => {
  it("uses the defaults when only the database URL is set", () => {
    expect(loadConfig({ DATABASE_URL })).toEqual({
      DATABASE_URL,
      HOST: "0.0.0.0",
      PORT: 3000,
      LOG_LEVEL: "info",
      LOG_FORMAT: "json",
      SHUTDOWN_TIMEOUT_MS: 10_000,
    });
  });

  it("converts numbers from strings and ignores unknown variables", () => {
    expect(
      loadConfig({ DATABASE_URL, PORT: "8080", SHUTDOWN_TIMEOUT_MS: "500", PATH: "/usr/bin" }),
    ).toMatchObject({ PORT: 8080, SHUTDOWN_TIMEOUT_MS: 500 });
  });

  it("treats an empty variable as not set", () => {
    expect(loadConfig({ DATABASE_URL, PORT: "" }).PORT).toBe(3000);
  });

  it.each([
    { name: "a missing database URL", env: {} },
    { name: "a port that is not a number", env: { DATABASE_URL, PORT: "http" } },
    { name: "a port out of range", env: { DATABASE_URL, PORT: "70000" } },
    { name: "an unknown log level", env: { DATABASE_URL, LOG_LEVEL: "verbose" } },
  ])("fails fast with $name", ({ env }) => {
    expect(() => loadConfig(env)).toThrow(ConfigError);
  });

  it("names the wrong variable in the error", () => {
    expect(() => loadConfig({ DATABASE_URL, PORT: "70000" })).toThrow(/PORT/);
  });
});
