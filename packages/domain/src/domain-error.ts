import type { InvalidValue } from "./errors.js";
import type { CompetitorId } from "./ids.js";
import type { PeriodKind, PeriodNumber } from "./period.js";
import type { RuleViolation } from "./rules/types.js";

export type SameCompetitors = {
  readonly code: "SAME_COMPETITORS";
};

export type RescheduleNotAllowed = {
  readonly code: "RESCHEDULE_NOT_ALLOWED";
  readonly status: "live" | "finished";
};

export type CompetitorNotInEvent = {
  readonly code: "COMPETITOR_NOT_IN_EVENT";
  readonly competitorId: CompetitorId;
};

export type PeriodMismatch = {
  readonly code: "PERIOD_MISMATCH";
  readonly expectedPeriod: PeriodNumber;
  readonly expectedKind: PeriodKind | null;
};

export type DomainError =
  | InvalidValue
  | SameCompetitors
  | RescheduleNotAllowed
  | CompetitorNotInEvent
  | PeriodMismatch
  | RuleViolation;
