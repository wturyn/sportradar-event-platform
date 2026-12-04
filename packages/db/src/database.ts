import type { ColumnType, Generated } from "kysely";

export type SportCode = "football" | "ice_hockey" | "volleyball";
export type EventStatusValue = "scheduled" | "live" | "finished";
export type PeriodKindValue = "regular" | "overtime" | "shootout";
export type PhaseValue = "playing" | "break";
export type IncidentTypeValue =
  | "event_started"
  | "points_scored"
  | "period_started"
  | "period_ended"
  | "event_ended";

type Timestamp = ColumnType<Date, Date, Date>;
type GeneratedTimestamp = ColumnType<Date, Date | undefined, Date>;
type JsonColumn = ColumnType<unknown, string, string>;

export type SportsTable = {
  code: SportCode;
  name: string;
};

export type CompetitorsTable = {
  id: Generated<string>;
  sport: SportCode;
  name: string;
};

export type CompetitionsTable = {
  id: Generated<string>;
  sport: SportCode;
  name: string;
};

export type EventsTable = {
  id: string;
  sport: SportCode;
  home_competitor_id: string;
  away_competitor_id: string;
  competition_id: string | null;
  start_time: Timestamp;
  venue: string | null;
  status: EventStatusValue;
  home_score: Generated<number>;
  away_score: Generated<number>;
  current_period: number | null;
  current_period_kind: PeriodKindValue | null;
  phase: PhaseValue | null;
  version: number;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
};

export type EventPeriodsTable = {
  event_id: string;
  period: number;
  period_kind: PeriodKindValue;
  home_score: Generated<number>;
  away_score: Generated<number>;
};

export type IncidentsTable = {
  id: string;
  event_id: string;
  sequence: number;
  type: IncidentTypeValue;
  payload: JsonColumn;
  occurred_at: Timestamp;
  created_at: GeneratedTimestamp;
};

export type Database = {
  sports: SportsTable;
  competitors: CompetitorsTable;
  competitions: CompetitionsTable;
  events: EventsTable;
  event_periods: EventPeriodsTable;
  incidents: IncidentsTable;
};
