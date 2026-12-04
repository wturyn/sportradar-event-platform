import { EventDto, type EventStatus, type EventDto as EventDtoType } from "@sep/schemas";
import type { Redis } from "ioredis";
import { Value } from "typebox/value";

export const CACHE_TTL_SECONDS: Readonly<Record<EventStatus, number>> = {
  live: 2,
  scheduled: 30,
  finished: 3600,
};

export const cacheKeyOf = (id: string): string => `event:${id}`;

export type EventCache = {
  readonly get: (id: string) => Promise<EventDtoType | undefined>;
  readonly set: (dto: EventDtoType) => Promise<void>;
};

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

export const createEventCache = (redis: Redis, onError: (error: unknown) => void): EventCache => ({
  get: async (id) => {
    try {
      const cached = await redis.get(cacheKeyOf(id));
      if (cached === null) {
        return undefined;
      }
      const value = parse(cached);
      return Value.Check(EventDto, value) ? value : undefined;
    } catch (error) {
      onError(error);
      return undefined;
    }
  },
  set: async (dto) => {
    try {
      await redis.set(cacheKeyOf(dto.id), JSON.stringify(dto), "EX", CACHE_TTL_SECONDS[dto.status]);
    } catch (error) {
      onError(error);
    }
  },
});
