import {
  competitionId,
  competitorId,
  createEvent,
  eventId,
  orThrow,
  startTime,
  venue,
  type CreateEventInput,
  type ScheduledEvent,
} from "../src/index.js";

export const HOME = orThrow(competitorId("0193a1b2-0000-7000-8000-000000000001"));
export const AWAY = orThrow(competitorId("0193a1b2-0000-7000-8000-000000000002"));
export const LEAGUE = orThrow(competitionId("0193a1b2-0000-7000-8000-000000000003"));
export const EVENT_ID = orThrow(eventId("0193a1b2-0000-7000-8000-000000000004"));
export const KICK_OFF = orThrow(startTime(new Date("2025-07-18T16:30:00Z")));
export const ARENA = orThrow(venue("Red Bull Arena"));

export const createInput = (overrides: Partial<CreateEventInput> = {}): CreateEventInput => ({
  id: EVENT_ID,
  sport: "football",
  homeCompetitorId: HOME,
  awayCompetitorId: AWAY,
  competitionId: LEAGUE,
  startTime: KICK_OFF,
  venue: ARENA,
  ...overrides,
});

export const scheduledEvent = (overrides: Partial<CreateEventInput> = {}): ScheduledEvent =>
  orThrow(createEvent(createInput(overrides)));
