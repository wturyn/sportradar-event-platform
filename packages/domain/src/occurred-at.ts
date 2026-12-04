import type { Brand } from "./brand.js";
import { invalidValue, type InvalidValue } from "./errors.js";
import { err, ok, type Result } from "./result.js";

export type OccurredAt = Brand<Date, "OccurredAt">;

const isOccurredAt = (value: Date): value is OccurredAt => !Number.isNaN(value.getTime());

export const occurredAt = (value: Date): Result<OccurredAt, InvalidValue> =>
  isOccurredAt(value) ? ok(value) : err(invalidValue("OccurredAt", value));
