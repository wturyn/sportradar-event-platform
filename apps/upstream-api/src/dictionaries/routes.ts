import type { Database } from "@sep/db";
import type { AppInstance } from "@sep/http";
import { listCompetitions, listCompetitors } from "@sep/read-model";
import { CompetitionList, CompetitorList } from "@sep/schemas";
import type { Kysely } from "kysely";

export type DictionaryDependencies = {
  readonly db: Kysely<Database>;
};

export const registerDictionaryRoutes = (app: AppInstance, deps: DictionaryDependencies): void => {
  app.get(
    "/competitors",
    {
      schema: {
        tags: ["dictionaries"],
        summary: "List competitors",
        description:
          "All competitors, sorted by sport and name. Use the id as homeCompetitorId or awayCompetitorId, and in points_scored incidents.",
        response: { 200: CompetitorList },
      },
    },
    async () => ({ items: await listCompetitors(deps.db) }),
  );

  app.get(
    "/competitions",
    {
      schema: {
        tags: ["dictionaries"],
        summary: "List competitions",
        description:
          "All competitions, sorted by sport and name. Use the id as competitionId when you create an event.",
        response: { 200: CompetitionList },
      },
    },
    async () => ({ items: await listCompetitions(deps.db) }),
  );
};
