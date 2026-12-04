import { createDatabase, migrateToLatest, seedDemoData, type Database } from "@sep/db";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import type { Kysely } from "kysely";

export const POSTGRES_IMAGE = "postgres:19.0-alpine";

export type TestDatabase = {
  readonly db: Kysely<Database>;
  readonly stop: () => Promise<void>;
};

export const startDatabase = async (): Promise<TestDatabase> => {
  const container = await new PostgreSqlContainer(POSTGRES_IMAGE).start();
  const db = createDatabase({ connectionString: container.getConnectionUri() });
  await migrateToLatest(db);
  await seedDemoData(db);
  return {
    db,
    stop: async () => {
      await db.destroy();
      await container.stop();
    },
  };
};
