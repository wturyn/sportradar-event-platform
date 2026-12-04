import { describe, expect, it } from "vitest";
import { EventDto, EventPage, ProblemDetails } from "../src/index.js";
import { isValid } from "./validator.js";

const liveEvent = {
  id: "0193a1b2-0000-7000-8000-000000000004",
  sport: "ice_hockey",
  status: "live",
  startTime: "2025-10-23T07:45:00Z",
  venue: "Heidi Horten Arena",
  competition: { id: "0193a1b2-0000-7000-8000-000000000003", name: "Ice Hockey League" },
  homeCompetitor: { id: "0193a1b2-0000-7000-8000-000000000001", name: "KAC" },
  awayCompetitor: { id: "0193a1b2-0000-7000-8000-000000000002", name: "Capitals" },
  score: { home: 2, away: 1 },
  periods: [
    { period: 1, periodKind: "regular", home: 1, away: 0 },
    { period: 2, periodKind: "regular", home: 1, away: 1 },
  ],
  live: { period: 2, periodKind: "regular", phase: "break" },
  version: 14,
  updatedAt: "2025-10-23T09:02:11Z",
};

const scheduledEvent = {
  ...liveEvent,
  status: "scheduled",
  venue: null,
  competition: null,
  score: { home: 0, away: 0 },
  periods: [],
  live: null,
  version: 1,
};

describe("EventDto", () => {
  it.each([
    { name: "a live event", event: liveEvent },
    { name: "a scheduled friendly event with no venue", event: scheduledEvent },
  ])("accepts $name", ({ event }) => {
    expect(isValid(EventDto, event)).toBe(true);
  });

  it.each([
    { name: "a negative score", event: { ...liveEvent, score: { home: -1, away: 0 } } },
    {
      name: "an unknown phase",
      event: { ...liveEvent, live: { period: 2, periodKind: "regular", phase: "paused" } },
    },
    { name: "version 0", event: { ...liveEvent, version: 0 } },
    { name: "an extra field", event: { ...liveEvent, internalNote: "x" } },
  ])("rejects $name", ({ event }) => {
    expect(isValid(EventDto, event)).toBe(false);
  });
});

describe("EventPage", () => {
  it("accepts a page with a cursor and the last page", () => {
    expect(isValid(EventPage, { items: [liveEvent], nextCursor: "eyJ0Ijoi" })).toBe(true);
    expect(isValid(EventPage, { items: [], nextCursor: null })).toBe(true);
  });
});

describe("ProblemDetails", () => {
  it("accepts a version mismatch", () => {
    expect(
      isValid(ProblemDetails, {
        type: "https://errors.example.com/version-mismatch",
        title: "Version mismatch",
        status: 412,
        detail: "The event has version 8, but If-Match has version 7.",
        instance: "/events/0193a1b2-0000-7000-8000-000000000004/incidents",
        code: "VERSION_MISMATCH",
      }),
    ).toBe(true);
  });

  it("accepts a validation error with issues and a duplicate with the existing id", () => {
    expect(
      isValid(ProblemDetails, {
        type: "https://errors.example.com/validation-error",
        title: "Validation error",
        status: 400,
        code: "VALIDATION_ERROR",
        errors: [{ path: "/startTime", message: "must match format date-time" }],
      }),
    ).toBe(true);
    expect(
      isValid(ProblemDetails, {
        type: "https://errors.example.com/duplicate-event",
        title: "Duplicate event",
        status: 409,
        code: "DUPLICATE_EVENT",
        existingEventId: "0193a1b2-0000-7000-8000-000000000004",
      }),
    ).toBe(true);
  });

  it.each([
    { name: "an unknown code", problem: { type: "x", title: "x", status: 400, code: "TEAPOT" } },
    {
      name: "a success status",
      problem: { type: "x", title: "x", status: 200, code: "INTERNAL_ERROR" },
    },
  ])("rejects $name", ({ problem }) => {
    expect(isValid(ProblemDetails, problem)).toBe(false);
  });
});
