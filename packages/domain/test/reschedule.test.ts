import { describe, expect, it } from "vitest";
import {
  orThrow,
  reschedule,
  startTime,
  venue,
  type FinishedEvent,
  type LiveEvent,
} from "../src/index.js";
import { period, score } from "./rules/helpers.js";
import { ARENA, KICK_OFF, scheduledEvent } from "./fixtures.js";

const LATER = orThrow(startTime(new Date("2025-07-19T16:30:00Z")));
const OTHER_ARENA = orThrow(venue("Merkur Arena"));

describe("reschedule", () => {
  it("changes the start time and keeps the venue", () => {
    const result = reschedule(scheduledEvent(), { startTime: LATER });

    expect(result).toMatchObject({
      ok: true,
      value: { startTime: LATER, venue: ARENA, version: 2 },
    });
  });

  it("changes the venue and keeps the start time", () => {
    const result = reschedule(scheduledEvent(), { venue: OTHER_ARENA });

    expect(result).toMatchObject({
      ok: true,
      value: { startTime: KICK_OFF, venue: OTHER_ARENA, version: 2 },
    });
  });

  it("removes the venue with null", () => {
    const result = reschedule(scheduledEvent(), { venue: null });

    expect(result).toMatchObject({ ok: true, value: { venue: null } });
  });

  it("rejects a request with no changes", () => {
    const result = reschedule(scheduledEvent(), {});

    expect(result).toMatchObject({ ok: false, error: { code: "INVALID_VALUE" } });
  });

  it("rejects a live event", () => {
    const live: LiveEvent = {
      ...scheduledEvent(),
      status: "live",
      phase: "playing",
      score: score(0, 0),
      endedPeriods: [],
      currentPeriod: period(1, "regular"),
    };

    expect(reschedule(live, { startTime: LATER })).toEqual({
      ok: false,
      error: { code: "RESCHEDULE_NOT_ALLOWED", status: "live" },
    });
  });

  it("rejects a finished event", () => {
    const finished: FinishedEvent = {
      ...scheduledEvent(),
      status: "finished",
      score: score(1, 0),
      endedPeriods: [period(1, "regular", 1, 0), period(2, "regular")],
    };

    expect(reschedule(finished, { startTime: LATER })).toMatchObject({
      ok: false,
      error: { code: "RESCHEDULE_NOT_ALLOWED", status: "finished" },
    });
  });
});
