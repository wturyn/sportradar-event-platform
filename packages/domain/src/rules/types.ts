import type { PeriodKind, PeriodNumber } from "../period.js";
import type { Result } from "../result.js";
import type { Points, Score, Side } from "../score.js";
import type { Sport } from "../sport.js";

export type PeriodState = {
  readonly number: PeriodNumber;
  readonly kind: PeriodKind;
  readonly score: Score;
};

export type RuleViolationCode =
  | "INVALID_TRANSITION"
  | "INVALID_POINTS"
  | "PERIOD_NOT_COMPLETE"
  | "EVENT_NOT_COMPLETE";

export type RuleViolation = {
  readonly code: RuleViolationCode;
  readonly reason: string;
};

export type RuleCheck = Result<void, RuleViolation>;

export type SportRules<S extends Sport = Sport> = {
  readonly sport: S;
  readonly canStartPeriod: (
    kind: PeriodKind,
    endedPeriods: readonly PeriodState[],
    score: Score,
  ) => RuleCheck;
  readonly canScore: (period: PeriodState, score: Score, delta: Points) => RuleCheck;
  readonly canEndPeriod: (period: PeriodState) => RuleCheck;
  readonly canEndEvent: (endedPeriods: readonly PeriodState[], score: Score) => RuleCheck;
  readonly scoreAfterPoints: (
    score: Score,
    period: PeriodState,
    side: Side,
    delta: Points,
  ) => Score;
  readonly scoreAfterPeriodEnded: (score: Score, period: PeriodState) => Score;
  readonly finalScore: (score: Score, endedPeriods: readonly PeriodState[]) => Score;
};
