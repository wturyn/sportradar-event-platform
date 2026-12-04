import { Type, type Static } from "typebox";
import { DateTime, EventStatus, PeriodKind, PeriodNumber, Sport, Uuid, Venue } from "./common.js";

export const EventIdParams = Type.Object({ id: Uuid }, { additionalProperties: false });
export type EventIdParams = Static<typeof EventIdParams>;

export const CreateEventBody = Type.Object(
  {
    sport: Sport,
    homeCompetitorId: Uuid,
    awayCompetitorId: Uuid,
    competitionId: Type.Optional(Uuid),
    startTime: DateTime,
    venue: Type.Optional(Venue),
  },
  { additionalProperties: false },
);
export type CreateEventBody = Static<typeof CreateEventBody>;

export const RescheduleBody = Type.Object(
  {
    startTime: Type.Optional(DateTime),
    venue: Type.Optional(Type.Union([Venue, Type.Null()])),
  },
  { additionalProperties: false, minProperties: 1 },
);
export type RescheduleBody = Static<typeof RescheduleBody>;

export const EventStartedBody = Type.Object(
  { type: Type.Literal("event_started"), occurredAt: DateTime },
  { additionalProperties: false },
);

export const PointsScoredBody = Type.Object(
  {
    type: Type.Literal("points_scored"),
    occurredAt: DateTime,
    competitorId: Uuid,
    points: Type.Integer({ minimum: 1 }),
  },
  { additionalProperties: false },
);

export const PeriodStartedBody = Type.Object(
  {
    type: Type.Literal("period_started"),
    occurredAt: DateTime,
    period: PeriodNumber,
    periodKind: PeriodKind,
  },
  { additionalProperties: false },
);

export const PeriodEndedBody = Type.Object(
  {
    type: Type.Literal("period_ended"),
    occurredAt: DateTime,
    period: PeriodNumber,
    periodKind: PeriodKind,
  },
  { additionalProperties: false },
);

export const EventEndedBody = Type.Object(
  { type: Type.Literal("event_ended"), occurredAt: DateTime },
  { additionalProperties: false },
);

export const AddIncidentBody = Type.Union([
  EventStartedBody,
  PointsScoredBody,
  PeriodStartedBody,
  PeriodEndedBody,
  EventEndedBody,
]);
export type AddIncidentBody = Static<typeof AddIncidentBody>;

export const ListOrder = Type.Union([Type.Literal("asc"), Type.Literal("desc")]);

export const LIMIT_DEFAULT = 20;
export const LIMIT_MAX = 100;

export const ListEventsQuery = Type.Object(
  {
    sport: Type.Optional(Sport),
    status: Type.Optional(EventStatus),
    from: Type.Optional(DateTime),
    to: Type.Optional(DateTime),
    competitorId: Type.Optional(Uuid),
    competitionId: Type.Optional(Uuid),
    order: Type.Optional(ListOrder),
    limit: Type.Optional(Type.Integer({ minimum: 1, maximum: LIMIT_MAX, default: LIMIT_DEFAULT })),
    cursor: Type.Optional(Type.String({ minLength: 1 })),
  },
  { additionalProperties: false },
);
export type ListEventsQuery = Static<typeof ListEventsQuery>;
