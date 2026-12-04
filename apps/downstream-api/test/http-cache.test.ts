import { describe, expect, it } from "vitest";
import { cacheControlFor, matchesIfNoneMatch } from "../src/events/http-cache.js";

describe("matchesIfNoneMatch", () => {
  it.each([
    { header: '"7"', expected: true },
    { header: 'W/"7"', expected: true },
    { header: '"6", "7"', expected: true },
    { header: "*", expected: true },
    { header: '"6"', expected: false },
    { header: "7", expected: false },
    { header: "", expected: false },
    { header: undefined, expected: false },
  ])('If-None-Match $header against "7" is $expected', ({ header, expected }) => {
    expect(matchesIfNoneMatch(header, '"7"')).toBe(expected);
  });
});

describe("cacheControlFor", () => {
  it.each([
    { status: "live", expected: "public, max-age=2" },
    { status: "scheduled", expected: "public, max-age=30" },
    { status: "finished", expected: "public, max-age=3600" },
  ] as const)("$status: $expected", ({ status, expected }) => {
    expect(cacheControlFor(status)).toBe(expected);
  });
});
