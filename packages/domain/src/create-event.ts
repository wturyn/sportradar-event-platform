import type { DomainError } from "./domain-error.js";
import type { ScheduledEvent } from "./event.js";
import type { CompetitionId, CompetitorId, EventId } from "./ids.js";
import { err, ok, type Result } from "./result.js";
import type { Sport } from "./sport.js";
import type { StartTime } from "./start-time.js";
import type { Venue } from "./venue.js";
import { INITIAL_VERSION } from "./version.js";

export type CreateEventInput = {
  readonly id: EventId;
  readonly sport: Sport;
  readonly homeCompetitorId: CompetitorId;
  readonly awayCompetitorId: CompetitorId;
  readonly competitionId: CompetitionId | null;
  readonly startTime: StartTime;
  readonly venue: Venue | null;
};

export const createEvent = (input: CreateEventInput): Result<ScheduledEvent, DomainError> => {
  if (input.homeCompetitorId === input.awayCompetitorId) {
    return err({ code: "SAME_COMPETITORS" });
  }
  return ok({ ...input, status: "scheduled", version: INITIAL_VERSION });
};
