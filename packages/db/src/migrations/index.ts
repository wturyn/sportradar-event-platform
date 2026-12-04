import type { Migration } from "kysely/migration";
import { initialSchema } from "./0001-initial-schema.js";

export const migrations: Readonly<Record<string, Migration>> = {
  "0001-initial-schema": initialSchema,
};
