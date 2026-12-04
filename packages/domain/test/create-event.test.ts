import { describe, expect, expectTypeOf, it } from "vitest";
import { createEvent, type ScheduledEvent } from "../src/index.js";
import { createInput, HOME } from "./fixtures.js";

describe("createEvent", () => {
  it("creates a scheduled event with version 1", () => {
    const result = createEvent(createInput());

    expect(result).toEqual({
      ok: true,
      value: { ...createInput(), status: "scheduled", version: 1 },
    });
  });

  it("allows an event with no competition and no venue", () => {
    const result = createEvent(createInput({ competitionId: null, venue: null }));

    expect(result.ok).toBe(true);
  });

  it("rejects the same competitor on both sides", () => {
    const result = createEvent(createInput({ homeCompetitorId: HOME, awayCompetitorId: HOME }));

    expect(result).toEqual({ ok: false, error: { code: "SAME_COMPETITORS" } });
  });

  it("returns a scheduled event type", () => {
    expectTypeOf(createEvent).returns.toExtend<
      { ok: true; value: ScheduledEvent } | { ok: false }
    >();
  });
});
