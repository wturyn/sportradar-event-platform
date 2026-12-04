import { assertNever } from "../assert-never.js";
import { addPoints } from "../score.js";
import {
  allowed,
  countPeriods,
  exactlyOnePoint,
  firstViolation,
  requireDraw,
  requireShootoutWinner,
  violation,
} from "./common.js";
import type { SportRules } from "./types.js";

const REGULAR_PERIODS = 2;
const OVERTIME_PERIODS = 2;

export const footballRules: SportRules<"football"> = {
  sport: "football",

  canStartPeriod: (kind, endedPeriods, score) => {
    const regular = countPeriods(endedPeriods, "regular");
    const overtime = countPeriods(endedPeriods, "overtime");
    const shootout = countPeriods(endedPeriods, "shootout");
    const regularPlayed = () =>
      regular === REGULAR_PERIODS
        ? allowed
        : violation("INVALID_TRANSITION", "the regular periods are not finished");
    const noShootout = () =>
      shootout === 0 ? allowed : violation("INVALID_TRANSITION", "the shootout was already played");

    switch (kind) {
      case "regular":
        return regular < REGULAR_PERIODS
          ? allowed
          : violation("INVALID_TRANSITION", "all regular periods were played");
      case "overtime":
        return firstViolation(
          regularPlayed,
          noShootout,
          () =>
            overtime < OVERTIME_PERIODS
              ? allowed
              : violation("INVALID_TRANSITION", "all overtime periods were played"),
          () => (overtime === 0 ? requireDraw(score, "overtime") : allowed),
        );
      case "shootout":
        return firstViolation(
          regularPlayed,
          noShootout,
          () =>
            overtime === 0 || overtime === OVERTIME_PERIODS
              ? allowed
              : violation("INVALID_TRANSITION", "the overtime is not finished"),
          () => requireDraw(score, "a shootout"),
        );
      default:
        return assertNever(kind);
    }
  },

  canScore: (_period, _score, delta) => exactlyOnePoint(delta),

  canEndPeriod: () => allowed,

  canEndEvent: (endedPeriods) => {
    const overtime = countPeriods(endedPeriods, "overtime");
    return firstViolation(
      () =>
        countPeriods(endedPeriods, "regular") === REGULAR_PERIODS
          ? allowed
          : violation("EVENT_NOT_COMPLETE", "the regular periods are not finished"),
      () =>
        overtime === 0 || overtime === OVERTIME_PERIODS
          ? allowed
          : violation("EVENT_NOT_COMPLETE", "the overtime is not finished"),
      () => requireShootoutWinner(endedPeriods),
    );
  },

  scoreAfterPoints: (score, period, side, delta) =>
    period.kind === "shootout" ? score : addPoints(score, side, delta),

  scoreAfterPeriodEnded: (score) => score,

  finalScore: (score) => score,
};
