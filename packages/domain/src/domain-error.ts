import type { InvalidValue } from "./errors.js";
import type { RuleViolation } from "./rules/types.js";

export type SameCompetitors = {
  readonly code: "SAME_COMPETITORS";
};

export type RescheduleNotAllowed = {
  readonly code: "RESCHEDULE_NOT_ALLOWED";
  readonly status: "live" | "finished";
};

export type DomainError = InvalidValue | SameCompetitors | RescheduleNotAllowed | RuleViolation;
