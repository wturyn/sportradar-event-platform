import { describe, expect, it } from "vitest";
import { SPORT_RULES } from "../../src/index.js";
import { codeOf, ONE, period, regularPeriods, score, TWO } from "./helpers.js";

const rules = SPORT_RULES.football;
const afterRegular = regularPeriods(2);
const afterOneOvertime = [...afterRegular, period(3, "overtime")];
const afterOvertime = [...afterOneOvertime, period(4, "overtime")];

describe("football rules", () => {
  describe("canStartPeriod", () => {
    it.each([
      {
        name: "second half",
        kind: "regular",
        ended: regularPeriods(1),
        score: score(0, 0),
        expected: "allowed",
      },
      {
        name: "third regular period",
        kind: "regular",
        ended: afterRegular,
        score: score(1, 1),
        expected: "INVALID_TRANSITION",
      },
      {
        name: "overtime after a draw",
        kind: "overtime",
        ended: afterRegular,
        score: score(1, 1),
        expected: "allowed",
      },
      {
        name: "overtime with a winner",
        kind: "overtime",
        ended: afterRegular,
        score: score(2, 1),
        expected: "INVALID_TRANSITION",
      },
      {
        name: "overtime during regular time",
        kind: "overtime",
        ended: regularPeriods(1),
        score: score(0, 0),
        expected: "INVALID_TRANSITION",
      },
      {
        name: "second overtime period with a winner",
        kind: "overtime",
        ended: afterOneOvertime,
        score: score(2, 1),
        expected: "allowed",
      },
      {
        name: "third overtime period",
        kind: "overtime",
        ended: afterOvertime,
        score: score(1, 1),
        expected: "INVALID_TRANSITION",
      },
      {
        name: "shootout after regular draw",
        kind: "shootout",
        ended: afterRegular,
        score: score(1, 1),
        expected: "allowed",
      },
      {
        name: "shootout after overtime draw",
        kind: "shootout",
        ended: afterOvertime,
        score: score(2, 2),
        expected: "allowed",
      },
      {
        name: "shootout in the middle of overtime",
        kind: "shootout",
        ended: afterOneOvertime,
        score: score(1, 1),
        expected: "INVALID_TRANSITION",
      },
      {
        name: "shootout with a winner",
        kind: "shootout",
        ended: afterRegular,
        score: score(1, 0),
        expected: "INVALID_TRANSITION",
      },
      {
        name: "second shootout",
        kind: "shootout",
        ended: [...afterRegular, period(3, "shootout", 4, 3)],
        score: score(1, 1),
        expected: "INVALID_TRANSITION",
      },
    ] as const)("$name: $expected", ({ kind, ended, score: current, expected }) => {
      expect(codeOf(rules.canStartPeriod(kind, ended, current))).toBe(expected);
    });
  });

  describe("canScore", () => {
    it("accepts one point", () => {
      expect(codeOf(rules.canScore(period(1, "regular"), score(0, 0), ONE))).toBe("allowed");
    });

    it("rejects two points", () => {
      expect(codeOf(rules.canScore(period(1, "regular"), score(0, 0), TWO))).toBe("INVALID_POINTS");
    });
  });

  describe("canEndEvent", () => {
    it.each([
      { name: "after regular time", ended: afterRegular, expected: "allowed" },
      { name: "after the first half", ended: regularPeriods(1), expected: "EVENT_NOT_COMPLETE" },
      {
        name: "in the middle of overtime",
        ended: afterOneOvertime,
        expected: "EVENT_NOT_COMPLETE",
      },
      { name: "after overtime", ended: afterOvertime, expected: "allowed" },
      {
        name: "after a decided shootout",
        ended: [...afterRegular, period(3, "shootout", 4, 3)],
        expected: "allowed",
      },
      {
        name: "after an undecided shootout",
        ended: [...afterRegular, period(3, "shootout", 3, 3)],
        expected: "EVENT_NOT_COMPLETE",
      },
    ])("$name: $expected", ({ ended, expected }) => {
      expect(codeOf(rules.canEndEvent(ended, score(1, 1)))).toBe(expected);
    });
  });

  describe("score", () => {
    it("counts goals in regular time and overtime", () => {
      expect(rules.scoreAfterPoints(score(1, 1), period(3, "overtime"), "home", ONE)).toEqual(
        score(2, 1),
      );
    });

    it("does not count shootout goals", () => {
      expect(rules.scoreAfterPoints(score(1, 1), period(3, "shootout"), "home", ONE)).toEqual(
        score(1, 1),
      );
    });

    it("keeps a draw in the final score after a shootout", () => {
      expect(rules.finalScore(score(1, 1), [...afterRegular, period(3, "shootout", 4, 3)])).toEqual(
        score(1, 1),
      );
    });
  });
});
