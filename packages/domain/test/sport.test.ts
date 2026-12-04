import { describe, expect, it } from "vitest";
import { isSport } from "../src/index.js";

describe("isSport", () => {
  it.each(["football", "ice_hockey", "volleyball"])("accepts %s", (value) => {
    expect(isSport(value)).toBe(true);
  });

  it.each(["", "tennis", "Football", "ice-hockey"])("rejects %j", (value) => {
    expect(isSport(value)).toBe(false);
  });
});
