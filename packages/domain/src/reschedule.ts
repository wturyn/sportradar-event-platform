import type { DomainError } from "./domain-error.js";
import { invalidValue } from "./errors.js";
import type { Event, ScheduledEvent } from "./event.js";
import { err, ok, type Result } from "./result.js";
import type { StartTime } from "./start-time.js";
import type { Venue } from "./venue.js";
import { nextVersion } from "./version.js";

export type RescheduleChanges = {
  readonly startTime?: StartTime;
  readonly venue?: Venue | null;
};

export const reschedule = (
  event: Event,
  changes: RescheduleChanges,
): Result<ScheduledEvent, DomainError> => {
  if (event.status !== "scheduled") {
    return err({ code: "RESCHEDULE_NOT_ALLOWED", status: event.status });
  }
  if (changes.startTime === undefined && changes.venue === undefined) {
    return err(invalidValue("RescheduleChanges", changes));
  }
  return ok({
    ...event,
    startTime: changes.startTime ?? event.startTime,
    venue: changes.venue === undefined ? event.venue : changes.venue,
    version: nextVersion(event.version),
  });
};
