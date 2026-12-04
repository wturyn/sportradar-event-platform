import type { Brand } from "./brand.js";
import { invalidValue, type InvalidValue } from "./errors.js";
import { err, ok, type Result } from "./result.js";

export type EventId = Brand<string, "EventId">;
export type IncidentId = Brand<string, "IncidentId">;
export type CompetitorId = Brand<string, "CompetitorId">;
export type CompetitionId = Brand<string, "CompetitionId">;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const isUuid = (value: string): boolean => UUID_PATTERN.test(value);

const uuidParser =
  <T extends string>(type: string, guard: (value: string) => value is T) =>
  (value: string): Result<T, InvalidValue> => {
    const normalized = value.toLowerCase();
    return guard(normalized) ? ok(normalized) : err(invalidValue(type, value));
  };

export const eventId = uuidParser("EventId", (value): value is EventId => isUuid(value));
export const incidentId = uuidParser("IncidentId", (value): value is IncidentId => isUuid(value));
export const competitorId = uuidParser("CompetitorId", (value): value is CompetitorId =>
  isUuid(value),
);
export const competitionId = uuidParser("CompetitionId", (value): value is CompetitionId =>
  isUuid(value),
);
