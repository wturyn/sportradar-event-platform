import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

export const ConfigSchema = Type.Object({
  DATABASE_URL: Type.String({ minLength: 1 }),
  HOST: Type.String({ minLength: 1, default: "0.0.0.0" }),
  PORT: Type.Integer({ minimum: 1, maximum: 65_535, default: 3000 }),
  LOG_LEVEL: Type.Union(
    [
      Type.Literal("fatal"),
      Type.Literal("error"),
      Type.Literal("warn"),
      Type.Literal("info"),
      Type.Literal("debug"),
      Type.Literal("trace"),
      Type.Literal("silent"),
    ],
    { default: "info" },
  ),
  LOG_FORMAT: Type.Union([Type.Literal("json"), Type.Literal("pretty")], { default: "json" }),
  SHUTDOWN_TIMEOUT_MS: Type.Integer({ minimum: 0, default: 10_000 }),
});

export type Config = Static<typeof ConfigSchema>;

export class ConfigError extends Error {
  override readonly name = "ConfigError";
}

export const loadConfig = (env: Readonly<Record<string, string | undefined>>): Config => {
  const provided = Object.fromEntries(
    Object.keys(ConfigSchema.properties).flatMap((key) => {
      const value = env[key];
      return value === undefined || value === "" ? [] : [[key, value]];
    }),
  );
  const value = Value.Default(ConfigSchema, Value.Convert(ConfigSchema, provided));
  if (Value.Check(ConfigSchema, value)) {
    return value;
  }
  const problems = Value.Errors(ConfigSchema, value).map(
    (error) => `${error.instancePath === "" ? "config" : error.instancePath} ${error.message}`,
  );
  throw new ConfigError(`Invalid configuration: ${problems.join("; ")}`);
};
