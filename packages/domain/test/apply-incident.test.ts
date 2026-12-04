import { describe, expect, expectTypeOf, it } from "vitest";
import {
  applyIncident,
  competitorId,
  orThrow,
  startEvent,
  type EventStarted,
  type LiveEvent,
  type PlayingEvent,
  type ScheduledEvent,
} from "../src/index.js";
import { AWAY, HOME, scheduledEvent } from "./fixtures.js";
import {
  ended,
  periodEnded,
  periodStarted,
  play,
  playOrThrow,
  scored,
  started,
} from "./incidents.js";

const STRANGER = orThrow(competitorId("0193a1b2-0000-7000-8000-0000000000ff"));

const codeOf = (result: ReturnType<typeof play>): string =>
  result.ok ? result.value.status : result.error.code;

describe("applyIncident", () => {
  describe("state machine", () => {
    const live = playOrThrow(scheduledEvent(), [started()]);
    const inBreak = playOrThrow(live, [periodEnded(1)]);
    const finished = playOrThrow(scheduledEvent(), [
      started(),
      periodEnded(1),
      periodStarted(2),
      periodEnded(2),
      ended(),
    ]);

    it.each([
      {
        name: "start a scheduled event",
        event: scheduledEvent(),
        incident: started(),
        expected: "live",
      },
      {
        name: "score before the start",
        event: scheduledEvent(),
        incident: scored(HOME),
        expected: "INVALID_TRANSITION",
      },
      {
        name: "start a live event again",
        event: live,
        incident: started(),
        expected: "INVALID_TRANSITION",
      },
      { name: "score while playing", event: live, incident: scored(HOME), expected: "live" },
      {
        name: "start a period while playing",
        event: live,
        incident: periodStarted(2),
        expected: "INVALID_TRANSITION",
      },
      {
        name: "end the event while playing",
        event: live,
        incident: ended(),
        expected: "INVALID_TRANSITION",
      },
      {
        name: "score during a break",
        event: inBreak,
        incident: scored(HOME),
        expected: "INVALID_TRANSITION",
      },
      {
        name: "end a period during a break",
        event: inBreak,
        incident: periodEnded(1),
        expected: "INVALID_TRANSITION",
      },
      {
        name: "start the next period",
        event: inBreak,
        incident: periodStarted(2),
        expected: "live",
      },
      {
        name: "skip a period",
        event: inBreak,
        incident: periodStarted(3),
        expected: "PERIOD_MISMATCH",
      },
      {
        name: "end the event too early",
        event: inBreak,
        incident: ended(),
        expected: "EVENT_NOT_COMPLETE",
      },
      {
        name: "end the wrong period",
        event: live,
        incident: periodEnded(2),
        expected: "PERIOD_MISMATCH",
      },
      {
        name: "end a period with the wrong kind",
        event: live,
        incident: periodEnded(1, "overtime"),
        expected: "PERIOD_MISMATCH",
      },
      {
        name: "score for a competitor outside the event",
        event: live,
        incident: scored(STRANGER),
        expected: "COMPETITOR_NOT_IN_EVENT",
      },
      {
        name: "score two points in football",
        event: live,
        incident: scored(HOME, 2),
        expected: "INVALID_POINTS",
      },
      {
        name: "any incident after the end",
        event: finished,
        incident: scored(HOME),
        expected: "INVALID_TRANSITION",
      },
    ])("$name: $expected", ({ event, incident, expected }) => {
      expect(codeOf(applyIncident(event, incident))).toBe(expected);
    });
  });

  describe("event state", () => {
    it("starts period 1 and increases the version", () => {
      const event = playOrThrow(scheduledEvent(), [started()]);

      expect(event).toMatchObject({
        status: "live",
        phase: "playing",
        version: 2,
        score: { home: 0, away: 0 },
        currentPeriod: { number: 1, kind: "regular", score: { home: 0, away: 0 } },
      });
    });

    it("updates the event score and the period score", () => {
      const event = playOrThrow(scheduledEvent(), [
        started(),
        scored(HOME),
        scored(AWAY),
        scored(HOME),
      ]);

      expect(event).toMatchObject({
        score: { home: 2, away: 1 },
        currentPeriod: { score: { home: 2, away: 1 } },
        version: 5,
      });
    });

    it("moves the current period to the ended periods at a break", () => {
      const event = playOrThrow(scheduledEvent(), [started(), scored(AWAY), periodEnded(1)]);

      expect(event).toMatchObject({
        phase: "break",
        endedPeriods: [{ number: 1, kind: "regular", score: { home: 0, away: 1 } }],
      });
      expect(event).not.toHaveProperty("currentPeriod");
    });
  });

  describe("typed transitions", () => {
    it("startEvent accepts only a scheduled event and returns a playing event", () => {
      expectTypeOf(startEvent).parameter(0).toEqualTypeOf<ScheduledEvent>();
      expectTypeOf(startEvent).parameter(1).toEqualTypeOf<EventStarted>();
      expectTypeOf(startEvent).returns.toEqualTypeOf<PlayingEvent>();
      expectTypeOf<LiveEvent>().not.toExtend<ScheduledEvent>();
    });
  });
});
