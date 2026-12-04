export type InvalidValue = {
  readonly code: "INVALID_VALUE";
  readonly type: string;
  readonly value: unknown;
};

export const invalidValue = (type: string, value: unknown): InvalidValue => ({
  code: "INVALID_VALUE",
  type,
  value,
});
