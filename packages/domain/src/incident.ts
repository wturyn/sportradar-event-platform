import type { CompetitorId, IncidentId } from "./ids.js";
import type { OccurredAt } from "./occurred-at.js";
import type { PeriodKind, PeriodNumber } from "./period.js";
import type { Points } from "./score.js";

type IncidentBase = {
  readonly id: IncidentId;
  readonly occurredAt: OccurredAt;
};

export type EventStarted = IncidentBase & {
  readonly type: "event_started";
};

export type PointsScored = IncidentBase & {
  readonly type: "points_scored";
  readonly competitorId: CompetitorId;
  readonly points: Points;
};

export type PeriodStarted = IncidentBase & {
  readonly type: "period_started";
  readonly period: PeriodNumber;
  readonly periodKind: PeriodKind;
};

export type PeriodEnded = IncidentBase & {
  readonly type: "period_ended";
  readonly period: PeriodNumber;
  readonly periodKind: PeriodKind;
};

export type EventEnded = IncidentBase & {
  readonly type: "event_ended";
};

export type Incident = EventStarted | PointsScored | PeriodStarted | PeriodEnded | EventEnded;

export type IncidentType = Incident["type"];
