import type { EventPeriodsTable, EventsTable, IncidentsTable } from "@sep/db";
import {
  assertNever,
  competitionId,
  competitorId,
  eventId,
  lastOf,
  orThrow,
  periodNumber,
  points,
  startTime,
  venue,
  version,
  type Event,
  type Incident,
  type NonEmptyArray,
  type PeriodState,
} from "@sep/domain";
import type { Insertable, Selectable } from "kysely";

export type EventRow = Selectable<EventsTable>;
export type EventPeriodRow = Selectable<EventPeriodsTable>;

const toPeriodState = (row: EventPeriodRow): PeriodState => ({
  number: orThrow(periodNumber(row.period)),
  kind: row.period_kind,
  score: { home: orThrow(points(row.home_score)), away: orThrow(points(row.away_score)) },
});

const nonEmpty = (periods: readonly PeriodState[], eventIdValue: string) => {
  const [first, ...rest] = periods;
  if (first === undefined) {
    throw new Error(`Event ${eventIdValue} has no periods but is not scheduled`);
  }
  const result: NonEmptyArray<PeriodState> = [first, ...rest];
  return result;
};

export const rowToEvent = (row: EventRow, periodRows: readonly EventPeriodRow[]): Event => {
  const base = {
    id: orThrow(eventId(row.id)),
    sport: row.sport,
    homeCompetitorId: orThrow(competitorId(row.home_competitor_id)),
    awayCompetitorId: orThrow(competitorId(row.away_competitor_id)),
    competitionId: row.competition_id === null ? null : orThrow(competitionId(row.competition_id)),
    startTime: orThrow(startTime(row.start_time)),
    venue: row.venue === null ? null : orThrow(venue(row.venue)),
    version: orThrow(version(row.version)),
  };
  const score = { home: orThrow(points(row.home_score)), away: orThrow(points(row.away_score)) };
  const periods = periodRows.toSorted((a, b) => a.period - b.period).map(toPeriodState);

  switch (row.status) {
    case "scheduled":
      return { ...base, status: "scheduled" };
    case "finished":
      return { ...base, status: "finished", score, endedPeriods: nonEmpty(periods, row.id) };
    case "live": {
      if (row.phase === "break") {
        return {
          ...base,
          status: "live",
          phase: "break",
          score,
          endedPeriods: nonEmpty(periods, row.id),
        };
      }
      const currentPeriod = periods.find((period) => period.number === row.current_period);
      if (currentPeriod === undefined) {
        throw new Error(`Event ${row.id} is playing but has no current period`);
      }
      return {
        ...base,
        status: "live",
        phase: "playing",
        score,
        endedPeriods: periods.filter((period) => period.number < currentPeriod.number),
        currentPeriod,
      };
    }
    default:
      return assertNever(row.status);
  }
};

const currentPeriodOf = (event: Event): PeriodState | undefined => {
  switch (event.status) {
    case "scheduled":
      return undefined;
    case "live":
      return event.phase === "playing" ? event.currentPeriod : lastOf(event.endedPeriods);
    case "finished":
      return lastOf(event.endedPeriods);
    default:
      return assertNever(event);
  }
};

export const periodsOf = (event: Event): readonly PeriodState[] => {
  switch (event.status) {
    case "scheduled":
      return [];
    case "live":
      return event.phase === "playing"
        ? [...event.endedPeriods, event.currentPeriod]
        : event.endedPeriods;
    case "finished":
      return event.endedPeriods;
    default:
      return assertNever(event);
  }
};

export const eventToRow = (event: Event): Insertable<EventsTable> => {
  const current = currentPeriodOf(event);
  const score = event.status === "scheduled" ? { home: 0, away: 0 } : event.score;
  return {
    id: event.id,
    sport: event.sport,
    home_competitor_id: event.homeCompetitorId,
    away_competitor_id: event.awayCompetitorId,
    competition_id: event.competitionId,
    start_time: event.startTime,
    venue: event.venue,
    status: event.status,
    home_score: score.home,
    away_score: score.away,
    current_period: current === undefined ? null : current.number,
    current_period_kind: current === undefined ? null : current.kind,
    phase: event.status === "live" ? event.phase : null,
    version: event.version,
  };
};

export const periodToRow = (id: string, period: PeriodState): Insertable<EventPeriodsTable> => ({
  event_id: id,
  period: period.number,
  period_kind: period.kind,
  home_score: period.score.home,
  away_score: period.score.away,
});

const payloadOf = (incident: Incident): Record<string, unknown> => {
  switch (incident.type) {
    case "points_scored":
      return { competitorId: incident.competitorId, points: incident.points };
    case "period_started":
    case "period_ended":
      return { period: incident.period, periodKind: incident.periodKind };
    case "event_started":
    case "event_ended":
      return {};
    default:
      return assertNever(incident);
  }
};

export const incidentToRow = (
  eventIdValue: string,
  sequence: number,
  incident: Incident,
): Insertable<IncidentsTable> => ({
  id: incident.id,
  event_id: eventIdValue,
  sequence,
  type: incident.type,
  payload: JSON.stringify(payloadOf(incident)),
  occurred_at: incident.occurredAt,
});
