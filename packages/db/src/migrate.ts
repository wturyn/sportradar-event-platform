import type { Kysely } from "kysely";
import { Migrator, type MigrationResult } from "kysely/migration";
import type { Database } from "./database.js";
import { migrations } from "./migrations/index.js";

export const migrateToLatest = async (
  db: Kysely<Database>,
): Promise<readonly MigrationResult[]> => {
  const migrator = new Migrator({
    db,
    provider: { getMigrations: () => Promise.resolve(migrations) },
  });
  const { error, results } = await migrator.migrateToLatest();
  if (error !== undefined) {
    throw new Error("Migration failed", { cause: error });
  }
  return results ?? [];
};
