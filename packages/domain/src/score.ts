import type { Brand } from "./brand.js";
import { invalidValue, type InvalidValue } from "./errors.js";
import { err, ok, orThrow, type Result } from "./result.js";

export type Points = Brand<number, "Points">;

const isPoints = (value: number): value is Points => Number.isInteger(value) && value >= 0;

export const points = (value: number): Result<Points, InvalidValue> =>
  isPoints(value) ? ok(value) : err(invalidValue("Points", value));

export type Side = "home" | "away";

export type Score = {
  readonly home: Points;
  readonly away: Points;
};

const NO_POINTS = orThrow(points(0));

export const ZERO_SCORE: Score = { home: NO_POINTS, away: NO_POINTS };

export const addPoints = (score: Score, side: Side, delta: Points): Score => ({
  ...score,
  [side]: orThrow(points(score[side] + delta)),
});

export const isDraw = (score: Score): boolean => score.home === score.away;
