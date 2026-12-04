import type { EventDto } from "@sep/schemas";
import type { EventCache } from "../cache/event-cache.js";
import { createSingleFlight } from "../cache/single-flight.js";

export type LoadEvent = (id: string) => Promise<EventDto | undefined>;

export const createCachedEventLoader = (
  cache: EventCache,
  loadFromDatabase: LoadEvent,
): LoadEvent => {
  const singleFlight = createSingleFlight<EventDto | undefined>();
  return async (id) => {
    const cached = await cache.get(id);
    if (cached !== undefined) {
      return cached;
    }
    return singleFlight.run(id, async () => {
      const dto = await loadFromDatabase(id);
      if (dto !== undefined) {
        await cache.set(dto);
      }
      return dto;
    });
  };
};
