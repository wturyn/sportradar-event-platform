import type { Database } from "@sep/db";
import type { EventDto } from "@sep/schemas";
import type { Kysely } from "kysely";
import { jsonArrayFrom } from "kysely/helpers/postgres";

export const eventDetailsQuery = (db: Kysely<Database>) =>
  db
    .selectFrom("events")
    .innerJoin("competitors as home", "home.id", "events.home_competitor_id")
    .innerJoin("competitors as away", "away.id", "events.away_competitor_id")
    .leftJoin("competitions", "competitions.id", "events.competition_id")
    .select((eb) => [
      "events.id",
      "events.sport",
      "events.status",
      "events.start_time",
      "events.venue",
      "events.competition_id",
      "competitions.name as competition_name",
      "events.home_competitor_id",
      "home.name as home_name",
      "events.away_competitor_id",
      "away.name as away_name",
      "events.home_score",
      "events.away_score",
      "events.current_period",
      "events.current_period_kind",
      "events.phase",
      "events.version",
      "events.updated_at",
      jsonArrayFrom(
        eb
          .selectFrom("event_periods")
          .select(["period", "period_kind", "home_score", "away_score"])
          .whereRef("event_periods.event_id", "=", "events.id")
          .orderBy("period"),
      ).as("periods"),
    ]);

export type EventDetailsRow = Awaited<
  ReturnType<ReturnType<typeof eventDetailsQuery>["executeTakeFirstOrThrow"]>
>;

export const rowToEventDto = (row: EventDetailsRow): EventDto => ({
  id: row.id,
  sport: row.sport,
  status: row.status,
  startTime: row.start_time.toISOString(),
  venue: row.venue,
  competition:
    row.competition_id === null || row.competition_name === null
      ? null
      : { id: row.competition_id, name: row.competition_name },
  homeCompetitor: { id: row.home_competitor_id, name: row.home_name },
  awayCompetitor: { id: row.away_competitor_id, name: row.away_name },
  score: { home: row.home_score, away: row.away_score },
  periods: row.periods.map((period) => ({
    period: period.period,
    periodKind: period.period_kind,
    home: period.home_score,
    away: period.away_score,
  })),
  live:
    row.status === "live" &&
    row.current_period !== null &&
    row.current_period_kind !== null &&
    row.phase !== null
      ? { period: row.current_period, periodKind: row.current_period_kind, phase: row.phase }
      : null,
  version: row.version,
  updatedAt: row.updated_at.toISOString(),
});

export const findEventDto = async (
  db: Kysely<Database>,
  id: string,
): Promise<EventDto | undefined> => {
  const row = await eventDetailsQuery(db).where("events.id", "=", id).executeTakeFirst();
  return row === undefined ? undefined : rowToEventDto(row);
};
