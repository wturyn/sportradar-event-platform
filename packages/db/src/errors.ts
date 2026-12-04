import pg from "pg";

export type DatabaseErrorInfo = {
  readonly code: string;
  readonly constraint: string | undefined;
};

export const UNIQUE_VIOLATION = "23505";
export const FOREIGN_KEY_VIOLATION = "23503";
export const CHECK_VIOLATION = "23514";

export const databaseErrorOf = (error: unknown): DatabaseErrorInfo | undefined =>
  error instanceof pg.DatabaseError && error.code !== undefined
    ? { code: error.code, constraint: error.constraint }
    : undefined;
