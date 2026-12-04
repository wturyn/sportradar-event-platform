import { assertNever } from "./assert-never.js";
import type { DomainError } from "./domain-error.js";
import type { BreakEvent, Event, FinishedEvent, PlayingEvent, ScheduledEvent } from "./event.js";
import type { CompetitorId } from "./ids.js";
import type {
  EventEnded,
  EventStarted,
  Incident,
  PeriodEnded,
  PeriodStarted,
  PointsScored,
} from "./incident.js";
import { append, lastOf } from "./non-empty-array.js";
import { FIRST_PERIOD, nextPeriod } from "./period.js";
import { err, ok, type Result } from "./result.js";
import { rulesFor } from "./rules/index.js";
import type { PeriodState, RuleViolation } from "./rules/types.js";
import { addPoints, ZERO_SCORE, type Side } from "./score.js";
import { nextVersion } from "./version.js";

type ApplyResult = Result<Event, DomainError>;

const notAllowed = (reason: string): ApplyResult =>
  err<RuleViolation>({ code: "INVALID_TRANSITION", reason });

const sideOf = (event: Event, competitorId: CompetitorId): Side | undefined => {
  if (competitorId === event.homeCompetitorId) {
    return "home";
  }
  if (competitorId === event.awayCompetitorId) {
    return "away";
  }
  return undefined;
};

const baseOf = (event: Event) => ({
  id: event.id,
  sport: event.sport,
  homeCompetitorId: event.homeCompetitorId,
  awayCompetitorId: event.awayCompetitorId,
  competitionId: event.competitionId,
  startTime: event.startTime,
  venue: event.venue,
  version: nextVersion(event.version),
});

export const startEvent = (event: ScheduledEvent, _incident: EventStarted): PlayingEvent => ({
  ...baseOf(event),
  status: "live",
  phase: "playing",
  score: ZERO_SCORE,
  endedPeriods: [],
  currentPeriod: { number: FIRST_PERIOD, kind: "regular", score: ZERO_SCORE },
});

export const scorePoints = (
  event: PlayingEvent,
  incident: PointsScored,
): Result<PlayingEvent, DomainError> => {
  const side = sideOf(event, incident.competitorId);
  if (side === undefined) {
    return err({ code: "COMPETITOR_NOT_IN_EVENT", competitorId: incident.competitorId });
  }
  const rules = rulesFor(event.sport);
  const check = rules.canScore(event.currentPeriod, event.score, incident.points);
  if (!check.ok) {
    return check;
  }
  return ok({
    ...event,
    version: nextVersion(event.version),
    score: rules.scoreAfterPoints(event.score, event.currentPeriod, side, incident.points),
    currentPeriod: {
      ...event.currentPeriod,
      score: addPoints(event.currentPeriod.score, side, incident.points),
    },
  });
};

export const endPeriod = (
  event: PlayingEvent,
  incident: PeriodEnded,
): Result<BreakEvent, DomainError> => {
  const current = event.currentPeriod;
  if (incident.period !== current.number || incident.periodKind !== current.kind) {
    return err({
      code: "PERIOD_MISMATCH",
      expectedPeriod: current.number,
      expectedKind: current.kind,
    });
  }
  const rules = rulesFor(event.sport);
  const check = rules.canEndPeriod(current);
  if (!check.ok) {
    return check;
  }
  return ok({
    ...baseOf(event),
    status: "live",
    phase: "break",
    score: rules.scoreAfterPeriodEnded(event.score, current),
    endedPeriods: append(event.endedPeriods, current),
  });
};

export const startPeriod = (
  event: BreakEvent,
  incident: PeriodStarted,
): Result<PlayingEvent, DomainError> => {
  const expectedPeriod = nextPeriod(lastOf(event.endedPeriods).number);
  if (incident.period !== expectedPeriod) {
    return err({ code: "PERIOD_MISMATCH", expectedPeriod, expectedKind: null });
  }
  const check = rulesFor(event.sport).canStartPeriod(
    incident.periodKind,
    event.endedPeriods,
    event.score,
  );
  if (!check.ok) {
    return check;
  }
  const currentPeriod: PeriodState = {
    number: incident.period,
    kind: incident.periodKind,
    score: ZERO_SCORE,
  };
  return ok({
    ...baseOf(event),
    status: "live",
    phase: "playing",
    score: event.score,
    endedPeriods: event.endedPeriods,
    currentPeriod,
  });
};

export const endEvent = (
  event: BreakEvent,
  _incident: EventEnded,
): Result<FinishedEvent, DomainError> => {
  const rules = rulesFor(event.sport);
  const check = rules.canEndEvent(event.endedPeriods, event.score);
  if (!check.ok) {
    return check;
  }
  return ok({
    ...baseOf(event),
    status: "finished",
    score: rules.finalScore(event.score, event.endedPeriods),
    endedPeriods: event.endedPeriods,
  });
};

const applyWhilePlaying = (event: PlayingEvent, incident: Incident): ApplyResult => {
  switch (incident.type) {
    case "points_scored":
      return scorePoints(event, incident);
    case "period_ended":
      return endPeriod(event, incident);
    case "event_started":
    case "period_started":
    case "event_ended":
      return notAllowed(`${incident.type} is not allowed while a period is in progress`);
    default:
      return assertNever(incident);
  }
};

const applyDuringBreak = (event: BreakEvent, incident: Incident): ApplyResult => {
  switch (incident.type) {
    case "period_started":
      return startPeriod(event, incident);
    case "event_ended":
      return endEvent(event, incident);
    case "event_started":
    case "points_scored":
    case "period_ended":
      return notAllowed(`${incident.type} is not allowed during a break`);
    default:
      return assertNever(incident);
  }
};

export const applyIncident = (event: Event, incident: Incident): ApplyResult => {
  switch (event.status) {
    case "scheduled":
      return incident.type === "event_started"
        ? ok(startEvent(event, incident))
        : notAllowed(`${incident.type} is not allowed before the event starts`);
    case "live":
      return event.phase === "playing"
        ? applyWhilePlaying(event, incident)
        : applyDuringBreak(event, incident);
    case "finished":
      return notAllowed("the event is finished");
    default:
      return assertNever(event);
  }
};
