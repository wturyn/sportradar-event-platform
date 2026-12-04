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
export { DEMO_COMPETITIONS, DEMO_COMPETITORS, seedDemoData } from "./seed.js";
export type { DemoEntry } from "./seed.js";
export {
  CHECK_VIOLATION,
  databaseErrorOf,
  FOREIGN_KEY_VIOLATION,
  UNIQUE_VIOLATION,
} from "./errors.js";
export type { DatabaseErrorInfo } from "./errors.js";
