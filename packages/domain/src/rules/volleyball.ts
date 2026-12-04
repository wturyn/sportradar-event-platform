import { addPoints, type Score } from "../score.js";
import { allowed, exactlyOnePoint, ONE_POINT, violation, winner } from "./common.js";
import type { SportRules } from "./types.js";

const SETS_TO_WIN = 3;
const DECIDING_SET = 5;
const SET_TARGET = 25;
const DECIDING_SET_TARGET = 15;
const MIN_LEAD = 2;

const isDecided = (score: Score): boolean => Math.max(score.home, score.away) >= SETS_TO_WIN;

export const volleyballRules: SportRules<"volleyball"> = {
  sport: "volleyball",

  canStartPeriod: (kind, _endedPeriods, score) => {
    if (kind !== "regular") {
      return violation("INVALID_TRANSITION", "volleyball has only regular sets");
    }
    return isDecided(score)
      ? violation("INVALID_TRANSITION", "the match is already decided")
      : allowed;
  },

  canScore: (_period, _score, delta) => exactlyOnePoint(delta),

  canEndPeriod: (period) => {
    const target = period.number === DECIDING_SET ? DECIDING_SET_TARGET : SET_TARGET;
    const { home, away } = period.score;
    return Math.max(home, away) >= target && Math.abs(home - away) >= MIN_LEAD
      ? allowed
      : violation(
          "PERIOD_NOT_COMPLETE",
          `a set ends at ${target} points with a lead of ${MIN_LEAD}`,
        );
  },

  canEndEvent: (_endedPeriods, score) =>
    isDecided(score)
      ? allowed
      : violation("EVENT_NOT_COMPLETE", `a competitor needs ${SETS_TO_WIN} sets`),

  scoreAfterPoints: (score) => score,

  scoreAfterPeriodEnded: (score, period) => {
    const setWinner = winner(period.score);
    return setWinner === undefined ? score : addPoints(score, setWinner, ONE_POINT);
  },

  finalScore: (score) => score,
};
