import type { Database } from "@sep/db";
import {
  applyIncident,
  createEvent,
  eventId,
  reschedule,
  type DomainError,
  type Event,
  type EventId,
  type EventRepository,
  type Incident,
  type IncidentId,
  type Result,
} from "@sep/domain";
import {
  AddIncidentBody,
  CreateEventBody,
  EventDto,
  EventIdParams,
  EventPage,
  ListEventsQuery,
  ProblemDetails,
  RescheduleBody,
  type EventDto as EventDtoType,
} from "@sep/schemas";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Kysely } from "kysely";
import { Type } from "typebox";
import { commandErrorToProblem } from "../http/domain-errors.js";
import { problem, sendProblem, type AppInstance } from "@sep/http";
import { findEventDto, listEvents } from "@sep/read-model";
import { parseCreateEvent, parseIfMatch, parseIncident, parseReschedule } from "./requests.js";

export type EventDependencies = {
  readonly db: Kysely<Database>;
  readonly repository: EventRepository;
  readonly newEventId: () => EventId;
  readonly newIncidentId: () => IncidentId;
};

export const etagOf = (version: number): string => `"${version}"`;

const IfMatchHeaders = Type.Object({ "if-match": Type.Optional(Type.String()) });

const commandResponses = {
  400: ProblemDetails,
  404: ProblemDetails,
  409: ProblemDetails,
  412: ProblemDetails,
  422: ProblemDetails,
  428: ProblemDetails,
};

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

type Command = {
  readonly request: FastifyRequest;
  readonly reply: FastifyReply;
  readonly id: string;
  readonly ifMatch: string | undefined;
  readonly successStatus: 200 | 201;
  readonly change: (event: Event) => Result<Event, DomainError>;
  readonly incident?: Incident;
  readonly logMessage: string;
  readonly logContext: Readonly<Record<string, unknown>>;
};

const runCommand = async (deps: EventDependencies, command: Command) => {
  const { request, reply } = command;
  const ifMatch = parseIfMatch(command.ifMatch);
  if (ifMatch.kind === "missing") {
    return sendProblem(
      reply,
      problem(428, "PRECONDITION_REQUIRED", "Precondition required", {
        detail: "Send the If-Match header with the ETag of the event.",
        instance: request.url,
      }),
    );
  }
  if (ifMatch.kind === "invalid") {
    return sendProblem(
      reply,
      problem(400, "VALIDATION_ERROR", "Validation error", {
        detail: 'The If-Match header must be one strong ETag, for example "7".',
        instance: request.url,
      }),
    );
  }
  const id = eventId(command.id);
  if (!id.ok) {
    return sendProblem(reply, commandErrorToProblem(id.error, request.url));
  }
  const event = await deps.repository.load(id.value);
  if (event === undefined) {
    return sendProblem(reply, notFound(request.url));
  }
  if (event.version !== ifMatch.version) {
    return sendProblem(
      reply,
      commandErrorToProblem(
        { code: "VERSION_MISMATCH", expectedVersion: ifMatch.version },
        request.url,
      ),
    );
  }
  const changed = command.change(event);
  if (!changed.ok) {
    return sendProblem(reply, commandErrorToProblem(changed.error, request.url));
  }
  const saved = await deps.repository.save(changed.value, ifMatch.version, command.incident);
  if (!saved.ok) {
    return sendProblem(reply, commandErrorToProblem(saved.error, request.url));
  }
  request.log.info(
    {
      eventId: event.id,
      version: changed.value.version,
      status: changed.value.status,
      ...command.logContext,
    },
    command.logMessage,
  );
  return sendEvent(reply, command.successStatus, await readAfterWrite(deps.db, event.id));
};

export const registerEventRoutes = (app: AppInstance, deps: EventDependencies): void => {
  app.post(
    "/events",
    {
      schema: {
        tags: ["events"],
        summary: "Create an event",
        description:
          "Creates a scheduled event. The response has the ETag of version 1. A second request with the same sport, competitors and start time gets 409 with existingEventId.",
        body: CreateEventBody,
        response: { 201: EventDto, 400: ProblemDetails, 409: ProblemDetails, 422: ProblemDetails },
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
      request.log.info(
        { eventId: event.value.id, version: event.value.version, sport: event.value.sport },
        "event created",
      );
      return sendEvent(reply, 201, await readAfterWrite(deps.db, event.value.id));
    },
  );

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
      return reply.send(page.value);
    },
  );

  app.get(
    "/events/:id",
    {
      schema: {
        tags: ["events"],
        summary: "Get one event",
        description:
          "Reads from the primary database. The ETag header is the version for If-Match.",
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

  app.post(
    "/events/:id/incidents",
    {
      schema: {
        tags: ["commands"],
        summary: "Add an incident",
        description:
          "Applies one incident (event_started, points_scored, period_started, period_ended, event_ended). Needs If-Match with the current ETag.",
        params: EventIdParams,
        headers: IfMatchHeaders,
        body: AddIncidentBody,
        response: { 201: EventDto, ...commandResponses },
      },
    },
    async (request, reply) => {
      const incident = parseIncident(deps.newIncidentId(), request.body);
      if (!incident.ok) {
        return sendProblem(reply, commandErrorToProblem(incident.error, request.url));
      }
      return runCommand(deps, {
        request,
        reply,
        id: request.params.id,
        ifMatch: request.headers["if-match"],
        successStatus: 201,
        change: (event) => applyIncident(event, incident.value),
        incident: incident.value,
        logMessage: "incident applied",
        logContext: { incidentId: incident.value.id, incidentType: incident.value.type },
      });
    },
  );

  app.post(
    "/events/:id/reschedule",
    {
      schema: {
        tags: ["commands"],
        summary: "Reschedule a scheduled event",
        description:
          "Changes startTime and/or venue. venue: null removes the venue. Only for scheduled events. Needs If-Match with the current ETag.",
        params: EventIdParams,
        headers: IfMatchHeaders,
        body: RescheduleBody,
        response: { 200: EventDto, ...commandResponses },
      },
    },
    async (request, reply) => {
      const changes = parseReschedule(request.body);
      if (!changes.ok) {
        return sendProblem(reply, commandErrorToProblem(changes.error, request.url));
      }
      return runCommand(deps, {
        request,
        reply,
        id: request.params.id,
        ifMatch: request.headers["if-match"],
        successStatus: 200,
        change: (event) => reschedule(event, changes.value),
        logMessage: "event rescheduled",
        logContext: { changed: Object.keys(changes.value) },
      });
    },
  );
};
