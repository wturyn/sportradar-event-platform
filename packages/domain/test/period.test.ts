import { describe, expect, it } from "vitest";
import { FIRST_PERIOD, nextPeriod, periodNumber } from "../src/index.js";

describe("periodNumber", () => {
  it.each([1, 2, 5])("accepts %d", (value) => {
    expect(periodNumber(value)).toEqual({ ok: true, value });
  });

  it.each([0, -1, 1.5, Number.NaN])("rejects %d", (value) => {
    expect(periodNumber(value)).toEqual({
      ok: false,
      error: { code: "INVALID_VALUE", type: "PeriodNumber", value },
    });
  });

  it("gives the next period", () => {
    expect(nextPeriod(FIRST_PERIOD)).toBe(2);
  });
});
