import { loadConfig as loadSchemaConfig, serverConfigProperties } from "@sep/http";
import { Type, type Static } from "typebox";

export const ConfigSchema = Type.Object({
  READ_DATABASE_URL: Type.String({ minLength: 1 }),
  ...serverConfigProperties(3001),
});

export type Config = Static<typeof ConfigSchema>;

export const loadConfig = (env: Readonly<Record<string, string | undefined>>): Config =>
  loadSchemaConfig(ConfigSchema, env);
