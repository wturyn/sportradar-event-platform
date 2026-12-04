import { assertNever } from "../assert-never.js";
import { addPoints, isDraw } from "../score.js";
import {
  allowed,
  countPeriods,
  exactlyOnePoint,
  findPeriod,
  firstViolation,
  ONE_POINT,
  requireDraw,
  requireShootoutWinner,
  violation,
  winner,
} from "./common.js";
import type { SportRules } from "./types.js";

const REGULAR_PERIODS = 3;
const OVERTIME_PERIODS = 1;

export const iceHockeyRules: SportRules<"ice_hockey"> = {
  sport: "ice_hockey",

  canStartPeriod: (kind, endedPeriods, score) => {
    const regular = countPeriods(endedPeriods, "regular");
    const regularPlayed = () =>
      regular === REGULAR_PERIODS
        ? allowed
        : violation("INVALID_TRANSITION", "the regular periods are not finished");
    const noShootout = () =>
      countPeriods(endedPeriods, "shootout") === 0
        ? allowed
        : violation("INVALID_TRANSITION", "the shootout was already played");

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
            countPeriods(endedPeriods, "overtime") < OVERTIME_PERIODS
              ? allowed
              : violation("INVALID_TRANSITION", "the overtime was already played"),
          () => requireDraw(score, "overtime"),
        );
      case "shootout":
        return firstViolation(regularPlayed, noShootout, () => requireDraw(score, "a shootout"));
      default:
        return assertNever(kind);
    }
  },

  canScore: (period, score, delta) =>
    firstViolation(
      () => exactlyOnePoint(delta),
      () =>
        period.kind === "overtime" && !isDraw(score)
          ? violation("INVALID_TRANSITION", "the overtime ends at the first goal")
          : allowed,
    ),

  canEndPeriod: () => allowed,

  canEndEvent: (endedPeriods) =>
    firstViolation(
      () =>
        countPeriods(endedPeriods, "regular") === REGULAR_PERIODS
          ? allowed
          : violation("EVENT_NOT_COMPLETE", "the regular periods are not finished"),
      () => requireShootoutWinner(endedPeriods),
    ),

  scoreAfterPoints: (score, period, side, delta) =>
    period.kind === "shootout" ? score : addPoints(score, side, delta),

  scoreAfterPeriodEnded: (score) => score,

  finalScore: (score, endedPeriods) => {
    const shootout = findPeriod(endedPeriods, "shootout");
    const shootoutWinner = shootout === undefined ? undefined : winner(shootout.score);
    return shootoutWinner === undefined ? score : addPoints(score, shootoutWinner, ONE_POINT);
  },
};
