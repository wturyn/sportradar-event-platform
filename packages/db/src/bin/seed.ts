import { createDatabase } from "../connection.js";
import { seedDemoData } from "../seed.js";

const connectionString = process.env["DATABASE_URL"];

if (connectionString === undefined || connectionString === "") {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const db = createDatabase({ connectionString, maxConnections: 1 });

try {
  await seedDemoData(db);
  console.log("Demo data is present");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await db.destroy();
}
