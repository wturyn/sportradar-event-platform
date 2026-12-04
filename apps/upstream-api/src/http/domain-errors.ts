import {
  assertNever,
  type CreateEventError,
  type DomainError,
  type SaveEventError,
} from "@sep/domain";
import type { ProblemDetails } from "@sep/schemas";
import { problem } from "./problem.js";

export type CommandError = DomainError | CreateEventError | SaveEventError;

export const commandErrorToProblem = (error: CommandError, instance: string): ProblemDetails => {
  switch (error.code) {
    case "INVALID_VALUE":
      return problem(400, "VALIDATION_ERROR", "Validation error", {
        detail: `The value is not a valid ${error.type}.`,
        instance,
      });
    case "SAME_COMPETITORS":
      return problem(422, "SAME_COMPETITORS", "Same competitors", {
        detail: "The home and the away competitor must be different.",
        instance,
      });
    case "UNKNOWN_REFERENCE":
      return problem(422, "UNKNOWN_REFERENCE", "Unknown reference", {
        detail: `No ${error.field} with this id exists in the sport of the event.`,
        field: error.field,
        instance,
      });
    case "DUPLICATE_EVENT":
      return problem(409, "DUPLICATE_EVENT", "Duplicate event", {
        detail: "An event with the same sport, competitors and start time exists.",
        existingEventId: error.existingEventId,
        instance,
      });
    case "VERSION_MISMATCH":
      return problem(412, "VERSION_MISMATCH", "Version mismatch", {
        detail: `The event changed after version ${error.expectedVersion}. Read it again.`,
        instance,
      });
    case "RESCHEDULE_NOT_ALLOWED":
      return problem(422, "RESCHEDULE_NOT_ALLOWED", "Reschedule not allowed", {
        detail: `A ${error.status} event cannot be rescheduled.`,
        instance,
      });
    case "COMPETITOR_NOT_IN_EVENT":
      return problem(422, "COMPETITOR_NOT_IN_EVENT", "Competitor not in event", {
        detail: `Competitor ${error.competitorId} does not take part in this event.`,
        instance,
      });
    case "PERIOD_MISMATCH":
      return problem(422, "PERIOD_MISMATCH", "Period mismatch", {
        detail:
          error.expectedKind === null
            ? `The expected period is ${error.expectedPeriod}.`
            : `The expected period is ${error.expectedPeriod} (${error.expectedKind}).`,
        instance,
      });
    case "INVALID_TRANSITION":
    case "INVALID_POINTS":
    case "PERIOD_NOT_COMPLETE":
    case "EVENT_NOT_COMPLETE":
      return problem(422, error.code, "Rule violation", { detail: error.reason, instance });
    default:
      return assertNever(error);
  }
};
