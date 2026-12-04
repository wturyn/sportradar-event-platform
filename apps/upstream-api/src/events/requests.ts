import {
  assertNever,
  competitionId,
  competitorId,
  occurredAt,
  ok,
  periodNumber,
  points,
  startTime,
  venue,
  version,
  type CreateEventInput,
  type EventId,
  type Incident,
  type IncidentId,
  type InvalidValue,
  type RescheduleChanges,
  type Result,
  type Version,
} from "@sep/domain";
import type { AddIncidentBody, CreateEventBody, RescheduleBody } from "@sep/schemas";

export const parseCreateEvent = (
  id: EventId,
  body: CreateEventBody,
): Result<CreateEventInput, InvalidValue> => {
  const home = competitorId(body.homeCompetitorId);
  if (!home.ok) {
    return home;
  }
  const away = competitorId(body.awayCompetitorId);
  if (!away.ok) {
    return away;
  }
  const competition =
    body.competitionId === undefined ? ok(null) : competitionId(body.competitionId);
  if (!competition.ok) {
    return competition;
  }
  const start = startTime(new Date(body.startTime));
  if (!start.ok) {
    return start;
  }
  const place = body.venue === undefined ? ok(null) : venue(body.venue);
  if (!place.ok) {
    return place;
  }
  return ok({
    id,
    sport: body.sport,
    homeCompetitorId: home.value,
    awayCompetitorId: away.value,
    competitionId: competition.value,
    startTime: start.value,
    venue: place.value,
  });
};

export const parseIncident = (
  id: IncidentId,
  body: AddIncidentBody,
): Result<Incident, InvalidValue> => {
  const at = occurredAt(new Date(body.occurredAt));
  if (!at.ok) {
    return at;
  }
  const base = { id, occurredAt: at.value };
  switch (body.type) {
    case "event_started":
    case "event_ended":
      return ok({ ...base, type: body.type });
    case "points_scored": {
      const competitor = competitorId(body.competitorId);
      if (!competitor.ok) {
        return competitor;
      }
      const value = points(body.points);
      if (!value.ok) {
        return value;
      }
      return ok({ ...base, type: body.type, competitorId: competitor.value, points: value.value });
    }
    case "period_started":
    case "period_ended": {
      const period = periodNumber(body.period);
      if (!period.ok) {
        return period;
      }
      return ok({ ...base, type: body.type, period: period.value, periodKind: body.periodKind });
    }
    default:
      return assertNever(body);
  }
};

export const parseReschedule = (body: RescheduleBody): Result<RescheduleChanges, InvalidValue> => {
  const start = body.startTime === undefined ? ok(undefined) : startTime(new Date(body.startTime));
  if (!start.ok) {
    return start;
  }
  const place =
    body.venue === undefined || body.venue === null ? ok(body.venue) : venue(body.venue);
  if (!place.ok) {
    return place;
  }
  return ok({
    ...(start.value === undefined ? {} : { startTime: start.value }),
    ...(place.value === undefined ? {} : { venue: place.value }),
  });
};

export type IfMatch =
  | { readonly kind: "missing" }
  | { readonly kind: "invalid" }
  | { readonly kind: "version"; readonly version: Version };

const STRONG_ETAG = /^"(\d+)"$/;

export const parseIfMatch = (header: string | undefined): IfMatch => {
  if (header === undefined || header === "") {
    return { kind: "missing" };
  }
  const digits = STRONG_ETAG.exec(header.trim())?.[1];
  const parsed = digits === undefined ? undefined : version(Number(digits));
  return parsed?.ok === true ? { kind: "version", version: parsed.value } : { kind: "invalid" };
};
