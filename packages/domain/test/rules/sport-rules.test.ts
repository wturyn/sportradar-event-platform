import { describe, expect, expectTypeOf, it } from "vitest";
import { rulesFor, SPORT_RULES, SPORTS, type SportRules } from "../../src/index.js";

describe("SPORT_RULES", () => {
  it.each(SPORTS)("has rules for %s", (sport) => {
    expect(rulesFor(sport).sport).toBe(sport);
  });

  it("ties each rules object to its sport in the type system", () => {
    expectTypeOf(SPORT_RULES.football).toEqualTypeOf<SportRules<"football">>();
    expectTypeOf(SPORT_RULES.volleyball.sport).toEqualTypeOf<"volleyball">();
  });
});
