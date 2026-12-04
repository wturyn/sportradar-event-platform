import type { Database } from "@sep/db";
import type { DictionaryEntry } from "@sep/schemas";
import type { Kysely } from "kysely";

export const listCompetitors = (db: Kysely<Database>): Promise<DictionaryEntry[]> =>
  db
    .selectFrom("competitors")
    .select(["id", "sport", "name"])
    .orderBy("sport")
    .orderBy("name")
    .execute();

export const listCompetitions = (db: Kysely<Database>): Promise<DictionaryEntry[]> =>
  db
    .selectFrom("competitions")
    .select(["id", "sport", "name"])
    .orderBy("sport")
    .orderBy("name")
    .execute();
