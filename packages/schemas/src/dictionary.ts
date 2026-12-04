import { Type, type Static } from "typebox";
import { Sport, Uuid } from "./common.js";

export const DictionaryEntry = Type.Object(
  { id: Uuid, sport: Sport, name: Type.String() },
  { additionalProperties: false },
);
export type DictionaryEntry = Static<typeof DictionaryEntry>;

export const CompetitorList = Type.Object(
  { items: Type.Array(DictionaryEntry) },
  { additionalProperties: false },
);
export type CompetitorList = Static<typeof CompetitorList>;

export const CompetitionList = Type.Object(
  { items: Type.Array(DictionaryEntry) },
  { additionalProperties: false },
);
export type CompetitionList = Static<typeof CompetitionList>;
