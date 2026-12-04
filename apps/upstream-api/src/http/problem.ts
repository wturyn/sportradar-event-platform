import type { ErrorCode, ProblemDetails } from "@sep/schemas";
import type { FastifyReply } from "fastify";

export const PROBLEM_CONTENT_TYPE = "application/problem+json";

type ProblemExtras = Omit<ProblemDetails, "type" | "title" | "status" | "code">;

export const problem = (
  status: number,
  code: ErrorCode,
  title: string,
  extras: ProblemExtras = {},
): ProblemDetails => ({
  type: `urn:problem-type:sep:${code.toLowerCase().replaceAll("_", "-")}`,
  title,
  status,
  code,
  ...extras,
});

export const sendProblem = (reply: FastifyReply, details: ProblemDetails): FastifyReply =>
  reply.code(details.status).type(PROBLEM_CONTENT_TYPE).send(details);
