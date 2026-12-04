import { describe, expect, it } from "vitest";
import { addPoints, isDraw, orThrow, points, ZERO_SCORE } from "../src/index.js";

const one = orThrow(points(1));

describe("points", () => {
  it.each([0, 1, 25])("accepts %d", (value) => {
    expect(points(value)).toEqual({ ok: true, value });
  });

  it.each([-1, 0.5, Number.NaN])("rejects %d", (value) => {
    expect(points(value)).toEqual({
      ok: false,
      error: { code: "INVALID_VALUE", type: "Points", value },
    });
  });
});

describe("score", () => {
  it("adds points to one side only", () => {
    const score = addPoints(addPoints(ZERO_SCORE, "home", one), "home", one);

    expect(score).toEqual({ home: 2, away: 0 });
  });

  it("does not change the original score", () => {
    addPoints(ZERO_SCORE, "away", one);

    expect(ZERO_SCORE).toEqual({ home: 0, away: 0 });
  });

  it("detects a draw", () => {
    expect(isDraw(ZERO_SCORE)).toBe(true);
    expect(isDraw(addPoints(ZERO_SCORE, "away", one))).toBe(false);
  });
});
