import { Type, type Static } from "typebox";

export const Uuid = Type.String({ format: "uuid" });

export const DateTime = Type.String({ format: "date-time" });

export const Sport = Type.Union([
  Type.Literal("football"),
  Type.Literal("ice_hockey"),
  Type.Literal("volleyball"),
]);
export type Sport = Static<typeof Sport>;

export const EventStatus = Type.Union([
  Type.Literal("scheduled"),
  Type.Literal("live"),
  Type.Literal("finished"),
]);
export type EventStatus = Static<typeof EventStatus>;

export const PeriodKind = Type.Union([
  Type.Literal("regular"),
  Type.Literal("overtime"),
  Type.Literal("shootout"),
]);
export type PeriodKind = Static<typeof PeriodKind>;

export const Phase = Type.Union([Type.Literal("playing"), Type.Literal("break")]);
export type Phase = Static<typeof Phase>;

export const Venue = Type.String({ minLength: 1, maxLength: 200 });

export const PeriodNumber = Type.Integer({ minimum: 1 });

export const ScoreValue = Type.Integer({ minimum: 0 });
