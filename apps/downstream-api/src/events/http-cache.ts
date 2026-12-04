import type { FastifyReply } from "fastify";
import type { EventStatus } from "@sep/schemas";

const MAX_AGE_SECONDS: Readonly<Record<EventStatus, number>> = {
  live: 2,
  scheduled: 30,
  finished: 3600,
};

export const LIST_MAX_AGE_SECONDS = 5;

export const cacheControlFor = (status: EventStatus): string =>
  `public, max-age=${MAX_AGE_SECONDS[status]}`;

export const listCacheControl = `public, max-age=${LIST_MAX_AGE_SECONDS}`;

export const etagOf = (version: number): string => `"${version}"`;

export const matchesIfNoneMatch = (header: string | undefined, etag: string): boolean => {
  if (header === undefined || header.trim() === "") {
    return false;
  }
  return header
    .split(",")
    .map((value) => value.trim().replace(/^W\//, ""))
    .some((value) => value === "*" || value === etag);
};

export const sendNotModified = (reply: FastifyReply): FastifyReply => reply.code(304).send();
