import { describe, expect, it } from "vitest";
import { SPORT_RULES } from "../../src/index.js";
import { codeOf, ONE, period, regularPeriods, score } from "./helpers.js";

const rules = SPORT_RULES.ice_hockey;
const afterRegular = regularPeriods(3);
const afterOvertime = [...afterRegular, period(4, "overtime")];

describe("ice hockey rules", () => {
  describe("canStartPeriod", () => {
    it.each([
      {
        name: "third period",
        kind: "regular",
        ended: regularPeriods(2),
        score: score(1, 0),
        expected: "allowed",
      },
      {
        name: "fourth regular period",
        kind: "regular",
        ended: afterRegular,
        score: score(1, 1),
        expected: "INVALID_TRANSITION",
      },
      {
        name: "overtime after a draw",
        kind: "overtime",
        ended: afterRegular,
        score: score(2, 2),
        expected: "allowed",
      },
      {
        name: "overtime with a winner",
        kind: "overtime",
        ended: afterRegular,
        score: score(3, 2),
        expected: "INVALID_TRANSITION",
      },
      {
        name: "second overtime",
        kind: "overtime",
        ended: afterOvertime,
        score: score(2, 2),
        expected: "INVALID_TRANSITION",
      },
      {
        name: "shootout after overtime draw",
        kind: "shootout",
        ended: afterOvertime,
        score: score(2, 2),
        expected: "allowed",
      },
      {
        name: "shootout during regular time",
        kind: "shootout",
        ended: regularPeriods(2),
        score: score(0, 0),
        expected: "INVALID_TRANSITION",
      },
    ] as const)("$name: $expected", ({ kind, ended, score: current, expected }) => {
      expect(codeOf(rules.canStartPeriod(kind, ended, current))).toBe(expected);
    });
  });

  describe("canScore", () => {
    it("accepts the first goal in overtime", () => {
      expect(codeOf(rules.canScore(period(4, "overtime"), score(2, 2), ONE))).toBe("allowed");
    });

    it("rejects a second goal in overtime", () => {
      expect(codeOf(rules.canScore(period(4, "overtime"), score(3, 2), ONE))).toBe(
        "INVALID_TRANSITION",
      );
    });

    it("accepts goals in regular time with any score", () => {
      expect(codeOf(rules.canScore(period(2, "regular"), score(3, 0), ONE))).toBe("allowed");
    });
  });

  describe("canEndEvent", () => {
    it.each([
      { name: "after regular time", ended: afterRegular, expected: "allowed" },
      { name: "after two periods", ended: regularPeriods(2), expected: "EVENT_NOT_COMPLETE" },
      { name: "after overtime", ended: afterOvertime, expected: "allowed" },
      {
        name: "after an undecided shootout",
        ended: [...afterOvertime, period(5, "shootout", 1, 1)],
        expected: "EVENT_NOT_COMPLETE",
      },
    ])("$name: $expected", ({ ended, expected }) => {
      expect(codeOf(rules.canEndEvent(ended, score(2, 2)))).toBe(expected);
    });
  });

  describe("score", () => {
    it("does not count shootout goals during the shootout", () => {
      expect(rules.scoreAfterPoints(score(2, 2), period(5, "shootout"), "away", ONE)).toEqual(
        score(2, 2),
      );
    });

    it("gives the shootout winner one goal in the final score", () => {
      expect(
        rules.finalScore(score(2, 2), [...afterOvertime, period(5, "shootout", 1, 2)]),
      ).toEqual(score(2, 3));
    });

    it("keeps the final score when there was no shootout", () => {
      expect(rules.finalScore(score(4, 2), afterRegular)).toEqual(score(4, 2));
    });
  });
});
