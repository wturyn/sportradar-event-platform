import type { Brand } from "./brand.js";
import { invalidValue, type InvalidValue } from "./errors.js";
import { err, ok, type Result } from "./result.js";

export type StartTime = Brand<Date, "StartTime">;

const isStartTime = (value: Date): value is StartTime => !Number.isNaN(value.getTime());

export const startTime = (value: Date): Result<StartTime, InvalidValue> =>
  isStartTime(value) ? ok(value) : err(invalidValue("StartTime", value));
