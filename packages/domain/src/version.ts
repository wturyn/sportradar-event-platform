import type { Brand } from "./brand.js";
import { invalidValue, type InvalidValue } from "./errors.js";
import { err, ok, orThrow, type Result } from "./result.js";

export type Version = Brand<number, "Version">;

const isVersion = (value: number): value is Version => Number.isInteger(value) && value >= 1;

export const version = (value: number): Result<Version, InvalidValue> =>
  isVersion(value) ? ok(value) : err(invalidValue("Version", value));

export const INITIAL_VERSION = orThrow(version(1));

export const nextVersion = (current: Version): Version => orThrow(version(current + 1));
