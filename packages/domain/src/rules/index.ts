import type { Sport } from "../sport.js";
import { footballRules } from "./football.js";
import { iceHockeyRules } from "./ice-hockey.js";
import type { SportRules } from "./types.js";
import { volleyballRules } from "./volleyball.js";

export const SPORT_RULES: { readonly [S in Sport]: SportRules<S> } = {
  football: footballRules,
  ice_hockey: iceHockeyRules,
  volleyball: volleyballRules,
};

export const rulesFor = (sport: Sport): SportRules => SPORT_RULES[sport];

export type {
  PeriodState,
  RuleCheck,
  RuleViolation,
  RuleViolationCode,
  SportRules,
} from "./types.js";
