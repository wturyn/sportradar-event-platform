import type { Brand } from "./brand.js";
import { invalidValue, type InvalidValue } from "./errors.js";
import { err, ok, type Result } from "./result.js";

export type Venue = Brand<string, "Venue">;

const MAX_LENGTH = 200;

const isVenue = (value: string): value is Venue =>
  value.length > 0 && value.length <= MAX_LENGTH && value === value.trim();

export const venue = (value: string): Result<Venue, InvalidValue> =>
  isVenue(value) ? ok(value) : err(invalidValue("Venue", value));
