import { describe, expect, expectTypeOf, it } from "vitest";
import { competitorId, eventId, type CompetitorId, type EventId } from "../src/index.js";

const VALID = "0193A1B2-C3D4-7E5F-8A9B-0C1D2E3F4A5B";

describe("ids", () => {
  it("accepts a UUID and normalizes it to lower case", () => {
    expect(eventId(VALID)).toEqual({ ok: true, value: VALID.toLowerCase() });
  });

  it.each(["", "not-a-uuid", "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5", `${VALID}0`])(
    "rejects %j",
    (value) => {
      expect(eventId(value)).toEqual({
        ok: false,
        error: { code: "INVALID_VALUE", type: "EventId", value },
      });
    },
  );

  it("keeps different ids apart in the type system", () => {
    expectTypeOf<CompetitorId>().not.toExtend<EventId>();
    expectTypeOf<EventId>().not.toExtend<CompetitorId>();
    expectTypeOf<string>().not.toExtend<EventId>();
    expectTypeOf(competitorId).returns.toExtend<
      { ok: true; value: CompetitorId } | { ok: false }
    >();
  });
});
