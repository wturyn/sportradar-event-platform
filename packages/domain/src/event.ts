import type { CompetitionId, CompetitorId, EventId } from "./ids.js";
import type { PeriodState } from "./rules/types.js";
import type { Score } from "./score.js";
import type { Sport } from "./sport.js";
import type { StartTime } from "./start-time.js";
import type { Venue } from "./venue.js";
import type { NonEmptyArray } from "./non-empty-array.js";
import type { Version } from "./version.js";

export type { NonEmptyArray } from "./non-empty-array.js";

type EventBase = {
  readonly id: EventId;
  readonly sport: Sport;
  readonly homeCompetitorId: CompetitorId;
  readonly awayCompetitorId: CompetitorId;
  readonly competitionId: CompetitionId | null;
  readonly startTime: StartTime;
  readonly venue: Venue | null;
  readonly version: Version;
};

export type ScheduledEvent = EventBase & {
  readonly status: "scheduled";
};

export type PlayingEvent = EventBase & {
  readonly status: "live";
  readonly phase: "playing";
  readonly score: Score;
  readonly endedPeriods: readonly PeriodState[];
  readonly currentPeriod: PeriodState;
};

export type BreakEvent = EventBase & {
  readonly status: "live";
  readonly phase: "break";
  readonly score: Score;
  readonly endedPeriods: NonEmptyArray<PeriodState>;
};

export type LiveEvent = PlayingEvent | BreakEvent;

export type FinishedEvent = EventBase & {
  readonly status: "finished";
  readonly score: Score;
  readonly endedPeriods: NonEmptyArray<PeriodState>;
};

export type Event = ScheduledEvent | LiveEvent | FinishedEvent;

export type EventStatus = Event["status"];
