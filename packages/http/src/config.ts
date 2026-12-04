import { Type, type Static, type TObject } from "typebox";
import { Value } from "typebox/value";

export const serverConfigProperties = (defaultPort: number) => ({
  HOST: Type.String({ minLength: 1, default: "0.0.0.0" }),
  PORT: Type.Integer({ minimum: 1, maximum: 65_535, default: defaultPort }),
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

export type ServerConfig = Static<TObject<ReturnType<typeof serverConfigProperties>>>;

export class ConfigError extends Error {
  override readonly name = "ConfigError";
}

export const loadConfig = <const Schema extends TObject>(
  schema: Schema,
  env: Readonly<Record<string, string | undefined>>,
): Static<Schema> => {
  const provided = Object.fromEntries(
    Object.keys(schema.properties).flatMap((key) => {
      const value = env[key];
      return value === undefined || value === "" ? [] : [[key, value]];
    }),
  );
  const value = Value.Default(schema, Value.Convert(schema, provided));
  if (Value.Check(schema, value)) {
    return value;
  }
  const problems = Value.Errors(schema, value).map(
    (error) => `${error.instancePath === "" ? "config" : error.instancePath} ${error.message}`,
  );
  throw new ConfigError(`Invalid configuration: ${problems.join("; ")}`);
};
