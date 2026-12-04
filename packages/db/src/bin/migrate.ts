import { createDatabase } from "../connection.js";
import { migrateToLatest } from "../migrate.js";

const connectionString = process.env["DATABASE_URL"];

if (connectionString === undefined || connectionString === "") {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const db = createDatabase({ connectionString, maxConnections: 1 });

try {
  const results = await migrateToLatest(db);
  for (const result of results) {
    console.log(`${result.status}: ${result.migrationName}`);
  }
  console.log(results.length === 0 ? "Database is up to date" : "Migrations applied");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await db.destroy();
}
