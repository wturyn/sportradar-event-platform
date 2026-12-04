import { Type, type Static } from "typebox";
import { Uuid } from "./common.js";

export const ErrorCode = Type.Union([
  Type.Literal("VALIDATION_ERROR"),
  Type.Literal("ROUTE_NOT_FOUND"),
  Type.Literal("EVENT_NOT_FOUND"),
  Type.Literal("DUPLICATE_EVENT"),
  Type.Literal("VERSION_MISMATCH"),
  Type.Literal("PRECONDITION_REQUIRED"),
  Type.Literal("INVALID_TRANSITION"),
  Type.Literal("PERIOD_MISMATCH"),
  Type.Literal("INVALID_POINTS"),
  Type.Literal("PERIOD_NOT_COMPLETE"),
  Type.Literal("EVENT_NOT_COMPLETE"),
  Type.Literal("RESCHEDULE_NOT_ALLOWED"),
  Type.Literal("UNKNOWN_REFERENCE"),
  Type.Literal("SAME_COMPETITORS"),
  Type.Literal("COMPETITOR_NOT_IN_EVENT"),
  Type.Literal("RATE_LIMITED"),
  Type.Literal("INTERNAL_ERROR"),
  Type.Literal("SERVICE_UNAVAILABLE"),
]);
export type ErrorCode = Static<typeof ErrorCode>;

export const ValidationIssue = Type.Object(
  { path: Type.String(), message: Type.String() },
  { additionalProperties: false },
);

export const ProblemDetails = Type.Object(
  {
    type: Type.String(),
    title: Type.String(),
    status: Type.Integer({ minimum: 400, maximum: 599 }),
    detail: Type.Optional(Type.String()),
    instance: Type.Optional(Type.String()),
    code: ErrorCode,
    field: Type.Optional(Type.String()),
    errors: Type.Optional(Type.Array(ValidationIssue)),
    existingEventId: Type.Optional(Uuid),
  },
  { additionalProperties: false, $id: "ProblemDetails" },
);
export type ProblemDetails = Static<typeof ProblemDetails>;
