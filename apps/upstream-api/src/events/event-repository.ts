import { databaseErrorOf, FOREIGN_KEY_VIOLATION, UNIQUE_VIOLATION, type Database } from "@sep/db";
import {
  err,
  eventId,
  ok,
  orThrow,
  type CreateEventError,
  type DuplicateEvent,
  type Event,
  type EventRepository,
  type ReferenceField,
  type Result,
  type SaveEventError,
} from "@sep/domain";
import type { Kysely } from "kysely";
import { eventToRow, incidentToRow, periodsOf, periodToRow, rowToEvent } from "./event-mapper.js";

const REFERENCE_FIELDS: Readonly<Record<string, ReferenceField>> = {
  events_home_competitor_fk: "homeCompetitorId",
  events_away_competitor_fk: "awayCompetitorId",
  events_competition_fk: "competitionId",
};

const NATURAL_KEY = "events_natural_key";

const findDuplicate = async (
  db: Kysely<Database>,
  event: Event,
): Promise<DuplicateEvent | undefined> => {
  const existing = await db
    .selectFrom("events")
    .select("id")
    .where("sport", "=", event.sport)
    .where("home_competitor_id", "=", event.homeCompetitorId)
    .where("away_competitor_id", "=", event.awayCompetitorId)
    .where("start_time", "=", event.startTime)
    .executeTakeFirst();
  return existing === undefined
    ? undefined
    : { code: "DUPLICATE_EVENT", existingEventId: orThrow(eventId(existing.id)) };
};

const translateCreateError = async (
  db: Kysely<Database>,
  event: Event,
  error: unknown,
): Promise<Result<void, CreateEventError>> => {
  const info = databaseErrorOf(error);
  if (info?.code === UNIQUE_VIOLATION && info.constraint === NATURAL_KEY) {
    const duplicate = await findDuplicate(db, event);
    if (duplicate !== undefined) {
      return err(duplicate);
    }
  }
  const field = info?.constraint === undefined ? undefined : REFERENCE_FIELDS[info.constraint];
  if (info?.code === FOREIGN_KEY_VIOLATION && field !== undefined) {
    return err({ code: "UNKNOWN_REFERENCE", field });
  }
  throw error;
};

export const createEventRepository = (db: Kysely<Database>): EventRepository => ({
  load: async (id) => {
    const row = await db.selectFrom("events").selectAll().where("id", "=", id).executeTakeFirst();
    if (row === undefined) {
      return undefined;
    }
    const periods = await db
      .selectFrom("event_periods")
      .selectAll()
      .where("event_id", "=", id)
      .orderBy("period")
      .execute();
    return rowToEvent(row, periods);
  },

  create: async (event) => {
    try {
      await db.insertInto("events").values(eventToRow(event)).execute();
      return ok(undefined);
    } catch (error) {
      return translateCreateError(db, event, error);
    }
  },

  save: async (event, expectedVersion, incident): Promise<Result<void, SaveEventError>> => {
    try {
      return await db.transaction().execute(async (trx) => {
        const updated = await trx
          .updateTable("events")
          .set({ ...eventToRow(event), updated_at: new Date() })
          .where("id", "=", event.id)
          .where("version", "=", expectedVersion)
          .executeTakeFirst();
        if (updated.numUpdatedRows === 0n) {
          return err({ code: "VERSION_MISMATCH", expectedVersion });
        }
        for (const period of periodsOf(event)) {
          const row = periodToRow(event.id, period);
          await trx
            .insertInto("event_periods")
            .values(row)
            .onConflict((conflict) =>
              conflict.columns(["event_id", "period"]).doUpdateSet({
                period_kind: row.period_kind,
                home_score: row.home_score,
                away_score: row.away_score,
              }),
            )
            .execute();
        }
        if (incident !== undefined) {
          const last = await trx
            .selectFrom("incidents")
            .select((eb) => eb.fn.max("sequence").as("sequence"))
            .where("event_id", "=", event.id)
            .executeTakeFirst();
          const sequence = (last?.sequence ?? 0) + 1;
          await trx
            .insertInto("incidents")
            .values(incidentToRow(event.id, sequence, incident))
            .execute();
        }
        return ok(undefined);
      });
    } catch (error) {
      const info = databaseErrorOf(error);
      if (info?.code === UNIQUE_VIOLATION && info.constraint === NATURAL_KEY) {
        const duplicate = await findDuplicate(db, event);
        if (duplicate !== undefined) {
          return err(duplicate);
        }
      }
      throw error;
    }
  },
});
