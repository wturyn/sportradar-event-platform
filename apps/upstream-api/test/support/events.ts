import { DEMO_COMPETITIONS, DEMO_COMPETITORS } from "@sep/db";
import {
  competitionId,
  competitorId,
  createEvent,
  eventId,
  incidentId,
  occurredAt,
  orThrow,
  periodNumber,
  points,
  startTime,
  type CompetitorId,
  type CreateEventInput,
  type Incident,
  type PeriodKind,
  type ScheduledEvent,
  type Sport,
} from "@sep/domain";
import { v7 as uuidv7 } from "uuid";

const demoCompetitor = (sport: Sport, index: number): CompetitorId => {
  const entry = DEMO_COMPETITORS.filter((competitor) => competitor.sport === sport)[index];
  if (entry === undefined) {
    throw new Error(`No demo competitor ${index} for ${sport}`);
  }
  return orThrow(competitorId(entry.id));
};

export const SALZBURG = demoCompetitor("football", 0);
export const STURM = demoCompetitor("football", 1);
export const RAPID = demoCompetitor("football", 2);
export const KAC = demoCompetitor("ice_hockey", 0);

const demoCompetition = (sport: Sport) =>
  orThrow(competitionId(DEMO_COMPETITIONS.find((entry) => entry.sport === sport)?.id ?? ""));

export const FOOTBALL_LEAGUE = demoCompetition("football");
export const ICE_HOCKEY_LEAGUE = demoCompetition("ice_hockey");

let minute = 0;

export const uniqueStartTime = () => {
  minute += 1;
  return orThrow(startTime(new Date(Date.UTC(2025, 6, 18, 0, minute))));
};

export const footballEvent = (overrides: Partial<CreateEventInput> = {}): ScheduledEvent =>
  orThrow(
    createEvent({
      id: orThrow(eventId(uuidv7())),
      sport: "football",
      homeCompetitorId: SALZBURG,
      awayCompetitorId: STURM,
      competitionId: FOOTBALL_LEAGUE,
      startTime: uniqueStartTime(),
      venue: null,
      ...overrides,
    }),
  );

const base = () => ({
  id: orThrow(incidentId(uuidv7())),
  occurredAt: orThrow(occurredAt(new Date("2025-07-18T16:30:00Z"))),
});

export const started = (): Incident => ({ ...base(), type: "event_started" });

export const scored = (competitor: CompetitorId): Incident => ({
  ...base(),
  type: "points_scored",
  competitorId: competitor,
  points: orThrow(points(1)),
});

export const periodEnded = (period: number, periodKind: PeriodKind = "regular"): Incident => ({
  ...base(),
  type: "period_ended",
  period: orThrow(periodNumber(period)),
  periodKind,
});

export const periodStarted = (period: number, periodKind: PeriodKind = "regular"): Incident => ({
  ...base(),
  type: "period_started",
  period: orThrow(periodNumber(period)),
  periodKind,
});

export const ended = (): Incident => ({ ...base(), type: "event_ended" });
