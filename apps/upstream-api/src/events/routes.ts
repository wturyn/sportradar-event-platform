import type { Database } from "@sep/db";
import { createEvent, type EventId, type EventRepository } from "@sep/domain";
import {
  CreateEventBody,
  EventDto,
  EventIdParams,
  ProblemDetails,
  type EventDto as EventDtoType,
} from "@sep/schemas";
import type { FastifyReply } from "fastify";
import type { Kysely } from "kysely";
import { commandErrorToProblem } from "../http/domain-errors.js";
import { problem, sendProblem } from "../http/problem.js";
import type { AppInstance } from "../http/types.js";
import { findEventDto } from "./event-read.js";
import { parseCreateEvent } from "./requests.js";

export type EventDependencies = {
  readonly db: Kysely<Database>;
  readonly repository: EventRepository;
  readonly newEventId: () => EventId;
};

export const etagOf = (version: number): string => `"${version}"`;

const sendEvent = (reply: FastifyReply, status: 200 | 201, dto: EventDtoType) =>
  reply.code(status).header("etag", etagOf(dto.version)).send(dto);

const notFound = (instance: string) =>
  problem(404, "EVENT_NOT_FOUND", "Event not found", {
    detail: "No event with this id exists.",
    instance,
  });

const readAfterWrite = async (db: Kysely<Database>, id: string): Promise<EventDtoType> => {
  const dto = await findEventDto(db, id);
  if (dto === undefined) {
    throw new Error(`Event ${id} was written but cannot be read`);
  }
  return dto;
};

export const registerEventRoutes = (app: AppInstance, deps: EventDependencies): void => {
  app.post(
    "/events",
    {
      schema: {
        body: CreateEventBody,
        response: {
          201: EventDto,
          400: ProblemDetails,
          409: ProblemDetails,
          422: ProblemDetails,
        },
      },
    },
    async (request, reply) => {
      const input = parseCreateEvent(deps.newEventId(), request.body);
      if (!input.ok) {
        return sendProblem(reply, commandErrorToProblem(input.error, request.url));
      }
      const event = createEvent(input.value);
      if (!event.ok) {
        return sendProblem(reply, commandErrorToProblem(event.error, request.url));
      }
      const created = await deps.repository.create(event.value);
      if (!created.ok) {
        return sendProblem(reply, commandErrorToProblem(created.error, request.url));
      }
      return sendEvent(reply, 201, await readAfterWrite(deps.db, event.value.id));
    },
  );

  app.get(
    "/events/:id",
    {
      schema: {
        params: EventIdParams,
        response: { 200: EventDto, 400: ProblemDetails, 404: ProblemDetails },
      },
    },
    async (request, reply) => {
      const dto = await findEventDto(deps.db, request.params.id);
      if (dto === undefined) {
        return sendProblem(reply, notFound(request.url));
      }
      return sendEvent(reply, 200, dto);
    },
  );
};
