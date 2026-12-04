export type Cursor = {
  readonly startTime: Date;
  readonly id: string;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const encodeCursor = (cursor: Cursor): string =>
  Buffer.from(JSON.stringify({ t: cursor.startTime.toISOString(), id: cursor.id })).toString(
    "base64url",
  );

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

export const decodeCursor = (value: string): Cursor | undefined => {
  const decoded = parseJson(Buffer.from(value, "base64url").toString("utf8"));
  if (
    typeof decoded !== "object" ||
    decoded === null ||
    !("t" in decoded) ||
    !("id" in decoded) ||
    typeof decoded.t !== "string" ||
    typeof decoded.id !== "string" ||
    !UUID_PATTERN.test(decoded.id)
  ) {
    return undefined;
  }
  const startTime = new Date(decoded.t);
  return Number.isNaN(startTime.getTime()) ? undefined : { startTime, id: decoded.id };
};
