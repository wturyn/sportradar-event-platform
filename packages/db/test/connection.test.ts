import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { sql } from "kysely";
import { describe, expect, it, vi } from "vitest";
import { createDatabase } from "../src/index.js";
import { POSTGRES_IMAGE } from "./database.js";

describe("createDatabase", () => {
  it("reports a lost idle connection and does not crash the process", async () => {
    const container = await new PostgreSqlContainer(POSTGRES_IMAGE).start();
    const onPoolError = vi.fn<(error: Error) => void>();
    const db = createDatabase({ connectionString: container.getConnectionUri(), onPoolError });

    await sql`SELECT 1`.execute(db);
    await container.stop();

    await vi.waitFor(() => {
      expect(onPoolError).toHaveBeenCalled();
    });
    await expect(sql`SELECT 1`.execute(db)).rejects.toThrow();
    await db.destroy();
  }, 120_000);

  it("fails fast when the database does not exist", async () => {
    const db = createDatabase({
      connectionString: "postgres://nobody:nothing@127.0.0.1:1/none",
      connectionTimeoutMs: 1000,
    });

    await expect(sql`SELECT 1`.execute(db)).rejects.toThrow();
    await db.destroy();
  });
});
