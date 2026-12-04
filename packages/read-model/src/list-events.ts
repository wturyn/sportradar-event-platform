import type { Database } from "@sep/db";
import { LIMIT_DEFAULT, type EventPage, type ListEventsQuery } from "@sep/schemas";
import type { Expression, ExpressionBuilder, Kysely, SqlBool } from "kysely";
import { decodeCursor, encodeCursor, type Cursor } from "./cursor.js";
import { eventDetailsQuery, rowToEventDto } from "./event-details.js";

export type InvalidCursor = { readonly code: "INVALID_CURSOR" };

export type ListEventsResult =
  | { readonly ok: true; readonly value: EventPage }
  | { readonly ok: false; readonly error: InvalidCursor };

type Side = "home" | "away";

const conditions = (
  eb: ExpressionBuilder<Database, "events">,
  query: ListEventsQuery,
  cursor: Cursor | undefined,
  side: Side | undefined,
): Expression<SqlBool> => {
  const list: Expression<SqlBool>[] = [];
  if (query.sport !== undefined) {
    list.push(eb("events.sport", "=", query.sport));
  }
  if (query.status !== undefined) {
    list.push(eb("events.status", "=", query.status));
  }
  if (query.competitionId !== undefined) {
    list.push(eb("events.competition_id", "=", query.competitionId));
  }
  if (query.from !== undefined) {
    list.push(eb("events.start_time", ">=", new Date(query.from)));
  }
  if (query.to !== undefined) {
    list.push(eb("events.start_time", "<", new Date(query.to)));
  }
  if (side !== undefined && query.competitorId !== undefined) {
    list.push(
      eb(
        side === "home" ? "events.home_competitor_id" : "events.away_competitor_id",
        "=",
        query.competitorId,
      ),
    );
  }
  if (cursor !== undefined) {
    list.push(
      eb(
        eb.refTuple("events.start_time", "events.id"),
        query.order === "desc" ? "<" : ">",
        eb.tuple(cursor.startTime, cursor.id),
      ),
    );
  }
  return eb.and(list);
};

const pageIds = (
  db: Kysely<Database>,
  query: ListEventsQuery,
  cursor: Cursor | undefined,
  side: Side | undefined,
  size: number,
) => {
  const direction = query.order === "desc" ? "desc" : "asc";
  return db
    .selectFrom("events")
    .select(["events.id", "events.start_time"])
    .where((eb) => conditions(eb, query, cursor, side))
    .orderBy("events.start_time", direction)
    .orderBy("events.id", direction)
    .limit(size);
};

const candidateIds = (
  db: Kysely<Database>,
  query: ListEventsQuery,
  cursor: Cursor | undefined,
  size: number,
) => {
  if (query.competitorId === undefined) {
    return pageIds(db, query, cursor, undefined, size).clearSelect().select("events.id");
  }
  const direction = query.order === "desc" ? "desc" : "asc";
  const home = db.selectFrom(pageIds(db, query, cursor, "home", size).as("home")).selectAll();
  const away = db.selectFrom(pageIds(db, query, cursor, "away", size).as("away")).selectAll();
  return db
    .selectFrom(home.unionAll(away).as("candidates"))
    .select("candidates.id")
    .orderBy("candidates.start_time", direction)
    .orderBy("candidates.id", direction)
    .limit(size);
};

export const listEvents = async (
  db: Kysely<Database>,
  query: ListEventsQuery,
): Promise<ListEventsResult> => {
  const cursor = query.cursor === undefined ? undefined : decodeCursor(query.cursor);
  if (query.cursor !== undefined && cursor === undefined) {
    return { ok: false, error: { code: "INVALID_CURSOR" } };
  }
  const limit = query.limit ?? LIMIT_DEFAULT;
  const direction = query.order === "desc" ? "desc" : "asc";
  const rows = await eventDetailsQuery(db)
    .where("events.id", "in", candidateIds(db, query, cursor, limit + 1))
    .orderBy("events.start_time", direction)
    .orderBy("events.id", direction)
    .execute();
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    ok: true,
    value: {
      items: page.map(rowToEventDto),
      nextCursor:
        rows.length > limit && last !== undefined
          ? encodeCursor({ startTime: last.start_time, id: last.id })
          : null,
    },
  };
};
