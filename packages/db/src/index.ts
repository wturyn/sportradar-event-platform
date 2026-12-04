export { createDatabase } from "./connection.js";
export type { ConnectionOptions } from "./connection.js";
export type {
  CompetitionsTable,
  CompetitorsTable,
  Database,
  EventPeriodsTable,
  EventStatusValue,
  EventsTable,
  IncidentsTable,
  IncidentTypeValue,
  PeriodKindValue,
  PhaseValue,
  SportCode,
  SportsTable,
} from "./database.js";
export { migrateToLatest } from "./migrate.js";
