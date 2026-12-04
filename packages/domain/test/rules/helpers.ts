import {
  orThrow,
  periodNumber,
  points,
  type PeriodKind,
  type PeriodState,
  type RuleCheck,
  type Score,
} from "../../src/index.js";

export const score = (home: number, away: number): Score => ({
  home: orThrow(points(home)),
  away: orThrow(points(away)),
});

export const period = (number: number, kind: PeriodKind, home = 0, away = 0): PeriodState => ({
  number: orThrow(periodNumber(number)),
  kind,
  score: score(home, away),
});

export const regularPeriods = (count: number): PeriodState[] =>
  Array.from({ length: count }, (_, index) => period(index + 1, "regular"));

export const ONE = orThrow(points(1));
export const TWO = orThrow(points(2));

export const codeOf = (check: RuleCheck): string => (check.ok ? "allowed" : check.error.code);
