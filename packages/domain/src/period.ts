import type { Brand } from "./brand.js";
import { invalidValue, type InvalidValue } from "./errors.js";
import { err, ok, orThrow, type Result } from "./result.js";

export const PERIOD_KINDS = ["regular", "overtime", "shootout"] as const;

export type PeriodKind = (typeof PERIOD_KINDS)[number];

export const PHASES = ["playing", "break"] as const;

export type Phase = (typeof PHASES)[number];

export type PeriodNumber = Brand<number, "PeriodNumber">;

const isPeriodNumber = (value: number): value is PeriodNumber =>
  Number.isInteger(value) && value >= 1;

export const periodNumber = (value: number): Result<PeriodNumber, InvalidValue> =>
  isPeriodNumber(value) ? ok(value) : err(invalidValue("PeriodNumber", value));

export const FIRST_PERIOD = orThrow(periodNumber(1));

export const nextPeriod = (period: PeriodNumber): PeriodNumber => orThrow(periodNumber(period + 1));
