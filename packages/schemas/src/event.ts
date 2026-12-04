import { Type, type Static } from "typebox";
import {
  DateTime,
  EventStatus,
  PeriodKind,
  PeriodNumber,
  Phase,
  ScoreValue,
  Sport,
  Uuid,
  Venue,
} from "./common.js";

export const NamedReference = Type.Object(
  { id: Uuid, name: Type.String() },
  { additionalProperties: false },
);

export const Score = Type.Object(
  { home: ScoreValue, away: ScoreValue },
  { additionalProperties: false },
);

export const PeriodDto = Type.Object(
  { period: PeriodNumber, periodKind: PeriodKind, home: ScoreValue, away: ScoreValue },
  { additionalProperties: false },
);

export const LiveDto = Type.Object(
  { period: PeriodNumber, periodKind: PeriodKind, phase: Phase },
  { additionalProperties: false },
);

export const EventDto = Type.Object(
  {
    id: Uuid,
    sport: Sport,
    status: EventStatus,
    startTime: DateTime,
    venue: Type.Union([Venue, Type.Null()]),
    competition: Type.Union([NamedReference, Type.Null()]),
    homeCompetitor: NamedReference,
    awayCompetitor: NamedReference,
    score: Score,
    periods: Type.Array(PeriodDto),
    live: Type.Union([LiveDto, Type.Null()]),
    version: Type.Integer({ minimum: 1 }),
    updatedAt: DateTime,
  },
  { additionalProperties: false, $id: "EventDto" },
);
export type EventDto = Static<typeof EventDto>;

export const EventPage = Type.Object(
  {
    items: Type.Array(EventDto),
    nextCursor: Type.Union([Type.String(), Type.Null()]),
  },
  { additionalProperties: false },
);
export type EventPage = Static<typeof EventPage>;
