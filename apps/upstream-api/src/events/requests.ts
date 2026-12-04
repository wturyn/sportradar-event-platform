import {
  competitionId,
  competitorId,
  ok,
  startTime,
  venue,
  type CreateEventInput,
  type EventId,
  type InvalidValue,
  type Result,
} from "@sep/domain";
import type { CreateEventBody } from "@sep/schemas";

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
