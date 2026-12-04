import {
  applyIncident,
  incidentId,
  occurredAt,
  orThrow,
  periodNumber,
  points,
  type CompetitorId,
  type DomainError,
  type Event,
  type Incident,
  type PeriodKind,
  type Result,
} from "../src/index.js";

const AT = orThrow(occurredAt(new Date("2025-07-18T16:30:00Z")));

let counter = 0;

const nextId = () => {
  counter += 1;
  return orThrow(incidentId(`0193a1b2-0000-7000-9000-${String(counter).padStart(12, "0")}`));
};

export const started = (): Incident => ({ id: nextId(), occurredAt: AT, type: "event_started" });

export const scored = (competitorId: CompetitorId, value = 1): Incident => ({
  id: nextId(),
  occurredAt: AT,
  type: "points_scored",
  competitorId,
  points: orThrow(points(value)),
});

export const periodStarted = (period: number, periodKind: PeriodKind = "regular"): Incident => ({
  id: nextId(),
  occurredAt: AT,
  type: "period_started",
  period: orThrow(periodNumber(period)),
  periodKind,
});

export const periodEnded = (period: number, periodKind: PeriodKind = "regular"): Incident => ({
  id: nextId(),
  occurredAt: AT,
  type: "period_ended",
  period: orThrow(periodNumber(period)),
  periodKind,
});

export const ended = (): Incident => ({ id: nextId(), occurredAt: AT, type: "event_ended" });

export const play = (event: Event, incidents: readonly Incident[]): Result<Event, DomainError> =>
  incidents.reduce<Result<Event, DomainError>>(
    (result, incident) => (result.ok ? applyIncident(result.value, incident) : result),
    { ok: true, value: event },
  );

export const playOrThrow = (event: Event, incidents: readonly Incident[]): Event =>
  orThrow(play(event, incidents));
