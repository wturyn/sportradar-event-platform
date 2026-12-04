import { loadConfig as loadSchemaConfig, serverConfigProperties } from "@sep/http";
import { Type, type Static } from "typebox";

export const ConfigSchema = Type.Object({
  READ_DATABASE_URL: Type.String({ minLength: 1 }),
  REDIS_URL: Type.String({ minLength: 1 }),
  RATE_LIMIT_MAX: Type.Integer({ minimum: 1, default: 300 }),
  RATE_LIMIT_WINDOW_MS: Type.Integer({ minimum: 1000, default: 60_000 }),
  TRUST_PROXY: Type.Boolean({ default: false }),
  ...serverConfigProperties(3001),
});

export type Config = Static<typeof ConfigSchema>;

export const loadConfig = (env: Readonly<Record<string, string | undefined>>): Config =>
  loadSchemaConfig(ConfigSchema, env);
