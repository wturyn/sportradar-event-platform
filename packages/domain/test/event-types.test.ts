import { describe, expectTypeOf, it } from "vitest";
import type {
  BreakEvent,
  Event,
  FinishedEvent,
  NonEmptyArray,
  PeriodState,
  PlayingEvent,
  ScheduledEvent,
} from "../src/index.js";

describe("event types", () => {
  it("has no score or periods on a scheduled event", () => {
    expectTypeOf<ScheduledEvent>().not.toHaveProperty("score");
    expectTypeOf<ScheduledEvent>().not.toHaveProperty("endedPeriods");
  });

  it("has a current period only while playing", () => {
    expectTypeOf<PlayingEvent>().toHaveProperty("currentPeriod");
    expectTypeOf<BreakEvent>().not.toHaveProperty("currentPeriod");
    expectTypeOf<FinishedEvent>().not.toHaveProperty("currentPeriod");
  });

  it("has at least one ended period during a break and after the end", () => {
    expectTypeOf<BreakEvent["endedPeriods"]>().toEqualTypeOf<NonEmptyArray<PeriodState>>();
    expectTypeOf<FinishedEvent["endedPeriods"]>().toEqualTypeOf<NonEmptyArray<PeriodState>>();
  });

  it("covers exactly three statuses", () => {
    expectTypeOf<Event["status"]>().toEqualTypeOf<"scheduled" | "live" | "finished">();
  });
});
