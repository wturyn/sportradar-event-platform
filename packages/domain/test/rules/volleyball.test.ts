import { describe, expect, it } from "vitest";
import { SPORT_RULES } from "../../src/index.js";
import { codeOf, ONE, period, regularPeriods, score } from "./helpers.js";

const rules = SPORT_RULES.volleyball;

describe("volleyball rules", () => {
  describe("canStartPeriod", () => {
    it.each([
      { name: "next set", kind: "regular", score: score(2, 1), expected: "allowed" },
      {
        name: "set after the match is decided",
        kind: "regular",
        score: score(3, 1),
        expected: "INVALID_TRANSITION",
      },
      { name: "overtime", kind: "overtime", score: score(2, 2), expected: "INVALID_TRANSITION" },
      { name: "shootout", kind: "shootout", score: score(2, 2), expected: "INVALID_TRANSITION" },
    ] as const)("$name: $expected", ({ kind, score: current, expected }) => {
      expect(codeOf(rules.canStartPeriod(kind, regularPeriods(3), current))).toBe(expected);
    });
  });

  describe("canEndPeriod", () => {
    it.each([
      { name: "25:23", set: 1, home: 25, away: 23, expected: "allowed" },
      { name: "25:24", set: 1, home: 25, away: 24, expected: "PERIOD_NOT_COMPLETE" },
      { name: "24:22", set: 2, home: 24, away: 22, expected: "PERIOD_NOT_COMPLETE" },
      { name: "30:28", set: 3, home: 30, away: 28, expected: "allowed" },
      { name: "deciding set 15:13", set: 5, home: 15, away: 13, expected: "allowed" },
      { name: "deciding set 15:14", set: 5, home: 15, away: 14, expected: "PERIOD_NOT_COMPLETE" },
      {
        name: "15:10 in a normal set",
        set: 4,
        home: 15,
        away: 10,
        expected: "PERIOD_NOT_COMPLETE",
      },
    ])("$name: $expected", ({ set, home, away, expected }) => {
      expect(codeOf(rules.canEndPeriod(period(set, "regular", home, away)))).toBe(expected);
    });
  });

  describe("canEndEvent", () => {
    it("allows the end with three sets", () => {
      expect(codeOf(rules.canEndEvent(regularPeriods(4), score(3, 1)))).toBe("allowed");
    });

    it("rejects the end with two sets", () => {
      expect(codeOf(rules.canEndEvent(regularPeriods(4), score(2, 2)))).toBe("EVENT_NOT_COMPLETE");
    });
  });

  describe("score", () => {
    it("does not count points in the event score", () => {
      expect(rules.scoreAfterPoints(score(1, 0), period(2, "regular"), "home", ONE)).toEqual(
        score(1, 0),
      );
    });

    it("gives the set winner one set", () => {
      expect(rules.scoreAfterPeriodEnded(score(1, 0), period(2, "regular", 23, 25))).toEqual(
        score(1, 1),
      );
    });
  });
});
