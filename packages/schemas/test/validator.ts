import { Ajv } from "ajv";
import addFormatsPlugin from "ajv-formats";
import type { TSchema } from "typebox";

const ajv = new Ajv({ allErrors: true, coerceTypes: "array", useDefaults: true });
addFormatsPlugin.default(ajv);

export const isValid = (schema: TSchema, value: unknown): boolean => ajv.validate(schema, value);
