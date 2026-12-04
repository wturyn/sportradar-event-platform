import { describe, expect, it } from "vitest";
import { INITIAL_VERSION, nextVersion, startTime, venue, version } from "../src/index.js";

describe("startTime", () => {
  it("accepts a valid date", () => {
    expect(startTime(new Date("2025-07-18T16:30:00Z")).ok).toBe(true);
  });

  it("rejects an invalid date", () => {
    expect(startTime(new Date("not a date"))).toMatchObject({
      ok: false,
      error: { code: "INVALID_VALUE", type: "StartTime" },
    });
  });
});

describe("venue", () => {
  it("accepts a name", () => {
    expect(venue("Red Bull Arena")).toEqual({ ok: true, value: "Red Bull Arena" });
  });

  it.each(["", " Arena", "Arena ", "x".repeat(201)])("rejects %j", (value) => {
    expect(venue(value)).toMatchObject({ ok: false, error: { type: "Venue" } });
  });
});

describe("version", () => {
  it("starts at 1 and increases by 1", () => {
    expect(INITIAL_VERSION).toBe(1);
    expect(nextVersion(INITIAL_VERSION)).toBe(2);
  });

  it.each([0, -1, 1.5])("rejects %d", (value) => {
    expect(version(value).ok).toBe(false);
  });
});
