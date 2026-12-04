import type { PeriodKind } from "../period.js";
import { err, ok, orThrow } from "../result.js";
import { isDraw, points, type Points, type Score, type Side } from "../score.js";
import type { PeriodState, RuleCheck, RuleViolationCode } from "./types.js";

export const ONE_POINT = orThrow(points(1));

export const allowed: RuleCheck = ok(undefined);

export const violation = (code: RuleViolationCode, reason: string): RuleCheck =>
  err({ code, reason });

export const countPeriods = (periods: readonly PeriodState[], kind: PeriodKind): number =>
  periods.filter((period) => period.kind === kind).length;

export const findPeriod = (
  periods: readonly PeriodState[],
  kind: PeriodKind,
): PeriodState | undefined => periods.find((period) => period.kind === kind);

export const winner = (score: Score): Side | undefined => {
  if (score.home > score.away) {
    return "home";
  }
  if (score.away > score.home) {
    return "away";
  }
  return undefined;
};

export const exactlyOnePoint = (delta: Points): RuleCheck =>
  delta === ONE_POINT ? allowed : violation("INVALID_POINTS", `points must be 1, got ${delta}`);

export const requireDraw = (score: Score, what: string): RuleCheck =>
  isDraw(score) ? allowed : violation("INVALID_TRANSITION", `${what} is allowed only after a draw`);

export const requireShootoutWinner = (periods: readonly PeriodState[]): RuleCheck => {
  const shootout = findPeriod(periods, "shootout");
  if (shootout !== undefined && winner(shootout.score) === undefined) {
    return violation("EVENT_NOT_COMPLETE", "the shootout has no winner");
  }
  return allowed;
};

export const firstViolation = (...checks: readonly (() => RuleCheck)[]): RuleCheck => {
  for (const check of checks) {
    const result = check();
    if (!result.ok) {
      return result;
    }
  }
  return allowed;
};
