import type { Event, ScheduledEvent } from "./event.js";
import type { EventId } from "./ids.js";
import type { Incident } from "./incident.js";
import type { Result } from "./result.js";
import type { Version } from "./version.js";

export type VersionMismatch = {
  readonly code: "VERSION_MISMATCH";
  readonly expectedVersion: Version;
};

export type DuplicateEvent = {
  readonly code: "DUPLICATE_EVENT";
  readonly existingEventId: EventId;
};

export type ReferenceField = "homeCompetitorId" | "awayCompetitorId" | "competitionId";

export type UnknownReference = {
  readonly code: "UNKNOWN_REFERENCE";
  readonly field: ReferenceField;
};

export type CreateEventError = DuplicateEvent | UnknownReference;

export type SaveEventError = VersionMismatch | DuplicateEvent;

export type EventRepository = {
  readonly load: (id: EventId) => Promise<Event | undefined>;
  readonly create: (event: ScheduledEvent) => Promise<Result<void, CreateEventError>>;
  readonly save: (
    event: Event,
    expectedVersion: Version,
    incident?: Incident,
  ) => Promise<Result<void, SaveEventError>>;
};
