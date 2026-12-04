import type { Static } from "typebox";
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  AddIncidentBody,
  CreateEventBody,
  ListEventsQuery,
  RescheduleBody,
  type PointsScoredBody,
} from "../src/index.js";
import { isValid } from "./validator.js";

const UUID_A = "0193a1b2-0000-7000-8000-000000000001";
const UUID_B = "0193a1b2-0000-7000-8000-000000000002";
const TIME = "2025-07-18T18:30:00+02:00";

const createBody = {
  sport: "football",
  homeCompetitorId: UUID_A,
  awayCompetitorId: UUID_B,
  startTime: TIME,
};

describe("CreateEventBody", () => {
  it.each([
    { name: "required fields only", body: createBody },
    {
      name: "with competition and venue",
      body: { ...createBody, competitionId: UUID_A, venue: "Red Bull Arena" },
    },
    { name: "UTC time with Z", body: { ...createBody, startTime: "2025-07-18T16:30:00Z" } },
  ])("accepts $name", ({ body }) => {
    expect(isValid(CreateEventBody, body)).toBe(true);
  });

  it.each([
    { name: "a time without offset", body: { ...createBody, startTime: "2025-07-18T18:30:00" } },
    { name: "an unknown sport", body: { ...createBody, sport: "tennis" } },
    {
      name: "a competitor id that is not a UUID",
      body: { ...createBody, homeCompetitorId: "salzburg" },
    },
    { name: "an empty venue", body: { ...createBody, venue: "" } },
    { name: "a null venue", body: { ...createBody, venue: null } },
    { name: "an unknown field", body: { ...createBody, status: "live" } },
    {
      name: "a missing start time",
      body: { sport: "football", homeCompetitorId: UUID_A, awayCompetitorId: UUID_B },
    },
  ])("rejects $name", ({ body }) => {
    expect(isValid(CreateEventBody, body)).toBe(false);
  });
});

describe("AddIncidentBody", () => {
  it.each([
    { type: "event_started", occurredAt: TIME },
    { type: "points_scored", occurredAt: TIME, competitorId: UUID_A, points: 1 },
    { type: "period_started", occurredAt: TIME, period: 2, periodKind: "regular" },
    { type: "period_ended", occurredAt: TIME, period: 3, periodKind: "overtime" },
    { type: "event_ended", occurredAt: TIME },
  ])("accepts $type", (body) => {
    expect(isValid(AddIncidentBody, body)).toBe(true);
  });

  it.each([
    { name: "an unknown type", body: { type: "goal", occurredAt: TIME } },
    {
      name: "points_scored without competitor",
      body: { type: "points_scored", occurredAt: TIME, points: 1 },
    },
    {
      name: "zero points",
      body: { type: "points_scored", occurredAt: TIME, competitorId: UUID_A, points: 0 },
    },
    {
      name: "period 0",
      body: { type: "period_started", occurredAt: TIME, period: 0, periodKind: "regular" },
    },
    {
      name: "an unknown period kind",
      body: { type: "period_ended", occurredAt: TIME, period: 1, periodKind: "extra_time" },
    },
    {
      name: "a field from another type",
      body: { type: "event_started", occurredAt: TIME, period: 1 },
    },
    { name: "no occurredAt", body: { type: "event_ended" } },
  ])("rejects $name", ({ body }) => {
    expect(isValid(AddIncidentBody, body)).toBe(false);
  });

  it("keeps the payload fields in the static type", () => {
    expectTypeOf<Static<typeof PointsScoredBody>>().toEqualTypeOf<{
      type: "points_scored";
      occurredAt: string;
      competitorId: string;
      points: number;
    }>();
    expectTypeOf<Static<typeof AddIncidentBody>["type"]>().toEqualTypeOf<
      "event_started" | "points_scored" | "period_started" | "period_ended" | "event_ended"
    >();
  });
});

describe("RescheduleBody", () => {
  it.each([
    { name: "a new start time", body: { startTime: TIME } },
    { name: "a new venue", body: { venue: "Merkur Arena" } },
    { name: "a removed venue", body: { venue: null } },
  ])("accepts $name", ({ body }) => {
    expect(isValid(RescheduleBody, body)).toBe(true);
  });

  it.each([
    { name: "an empty body", body: {} },
    { name: "an unknown field", body: { sport: "football" } },
    { name: "a time without offset", body: { startTime: "2025-07-19" } },
  ])("rejects $name", ({ body }) => {
    expect(isValid(RescheduleBody, body)).toBe(false);
  });

  it("separates a missing venue from a null venue in the static type", () => {
    expectTypeOf<Static<typeof RescheduleBody>>().toEqualTypeOf<{
      startTime?: string;
      venue?: string | null;
    }>();
  });
});

describe("ListEventsQuery", () => {
  it("accepts all filters, with the limit as a query string", () => {
    const query = {
      sport: "ice_hockey",
      status: "live",
      from: "2025-10-23T00:00:00Z",
      to: "2025-10-24T00:00:00Z",
      competitorId: UUID_A,
      competitionId: UUID_B,
      order: "desc",
      limit: "50",
      cursor: "eyJ0Ijoi",
    };

    expect(isValid(ListEventsQuery, query)).toBe(true);
    expect(query.limit).toBe(50);
  });

  it("sets the default limit", () => {
    const query: Record<string, unknown> = {};

    expect(isValid(ListEventsQuery, query)).toBe(true);
    expect(query["limit"]).toBe(20);
  });

  it.each([
    { name: "a limit over 100", query: { limit: "101" } },
    { name: "a limit of 0", query: { limit: "0" } },
    { name: "an unknown order", query: { order: "random" } },
    { name: "an unknown filter", query: { team: UUID_A } },
  ])("rejects $name", ({ query }) => {
    expect(isValid(ListEventsQuery, query)).toBe(false);
  });
});
