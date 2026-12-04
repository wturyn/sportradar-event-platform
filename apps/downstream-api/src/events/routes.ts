import type { Database } from "@sep/db";
import { problem, sendProblem, type AppInstance } from "@sep/http";
import { listEvents } from "@sep/read-model";
import { EventDto, EventIdParams, EventPage, ListEventsQuery, ProblemDetails } from "@sep/schemas";
import type { Kysely } from "kysely";
import { Type } from "typebox";
import {
  cacheControlFor,
  etagOf,
  listCacheControl,
  matchesIfNoneMatch,
  sendNotModified,
} from "./http-cache.js";
import type { LoadEvent } from "./event-loader.js";

export type EventDependencies = {
  readonly db: Kysely<Database>;
  readonly loadEvent: LoadEvent;
};

const IfNoneMatchHeaders = Type.Object({ "if-none-match": Type.Optional(Type.String()) });

export const registerEventRoutes = (app: AppInstance, deps: EventDependencies): void => {
  app.get(
    "/events",
    {
      schema: {
        tags: ["events"],
        summary: "List events",
        description:
          "Filters can be combined. Cursor pagination: pass nextCursor from the previous page as cursor. from is included, to is not.",
        querystring: ListEventsQuery,
        response: { 200: EventPage, 400: ProblemDetails },
      },
    },
    async (request, reply) => {
      const page = await listEvents(deps.db, request.query);
      if (!page.ok) {
        return sendProblem(
          reply,
          problem(400, "VALIDATION_ERROR", "Validation error", {
            detail: "The cursor is not valid. Use the nextCursor value from a previous page.",
            field: "cursor",
            instance: request.url,
          }),
        );
      }
      return reply.header("cache-control", listCacheControl).send(page.value);
    },
  );

  app.get(
    "/events/:id",
    {
      schema: {
        tags: ["events"],
        summary: "Get one event",
        description:
          "The ETag header is the event version. Send it as If-None-Match to get 304 Not Modified while the event has not changed. Cache-Control depends on the status: live 2 s, scheduled 30 s, finished 1 h. The server also caches single events in Redis with the same TTLs.",
        params: EventIdParams,
        headers: IfNoneMatchHeaders,
        response: {
          200: EventDto,
          304: Type.Null({ description: "Not Modified: the event did not change. No body." }),
          400: ProblemDetails,
          404: ProblemDetails,
        },
      },
    },
    async (request, reply) => {
      const dto = await deps.loadEvent(request.params.id);
      if (dto === undefined) {
        return sendProblem(
          reply,
          problem(404, "EVENT_NOT_FOUND", "Event not found", {
            detail: "No event with this id exists.",
            instance: request.url,
          }),
        );
      }
      const etag = etagOf(dto.version);
      reply.header("etag", etag).header("cache-control", cacheControlFor(dto.status));
      if (matchesIfNoneMatch(request.headers["if-none-match"], etag)) {
        return sendNotModified(reply);
      }
      return reply.code(200).send(dto);
    },
  );
};
