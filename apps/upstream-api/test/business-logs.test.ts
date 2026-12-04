import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApi, type TestApi } from "./support/api.js";
import { SALZBURG, STURM } from "./support/events.js";

type LogLine = Readonly<Record<string, unknown>>;

const lines: LogLine[] = [];
let api: TestApi;

beforeAll(async () => {
  api = await startApi({
    logger: {
      level: "info",
      stream: {
        write: (line: string) => {
          const parsed: unknown = JSON.parse(line);
          if (typeof parsed === "object" && parsed !== null) {
            lines.push(Object.fromEntries(Object.entries(parsed)));
          }
        },
      },
    },
  });
}, 120_000);

afterAll(async () => {
  await api.stop();
});

const AT = "2025-07-18T18:30:00+02:00";

describe("business event logs", () => {
  it("writes one line for each successful command, with the event id and version", async () => {
    const created = await api.app.inject({
      method: "POST",
      url: "/events",
      headers: { "x-request-id": "create-1" },
      payload: {
        sport: "football",
        homeCompetitorId: SALZBURG,
        awayCompetitorId: STURM,
        startTime: AT,
      },
    });
    const eventId = created.json<{ id: string }>().id;
    await api.app.inject({
      method: "POST",
      url: `/events/${eventId}/reschedule`,
      headers: { "if-match": '"1"' },
      payload: { venue: "Red Bull Arena" },
    });
    await api.app.inject({
      method: "POST",
      url: `/events/${eventId}/incidents`,
      headers: { "if-match": '"2"' },
      payload: { type: "event_started", occurredAt: AT },
    });
    await api.app.inject({
      method: "POST",
      url: `/events/${eventId}/incidents`,
      headers: { "if-match": '"2"' },
      payload: { type: "event_ended", occurredAt: AT },
    });

    const business = lines.filter((line) => line["eventId"] === eventId);

    expect(business).toEqual([
      expect.objectContaining({
        msg: "event created",
        reqId: "create-1",
        version: 1,
        sport: "football",
      }),
      expect.objectContaining({
        msg: "event rescheduled",
        version: 2,
        status: "scheduled",
        changed: ["venue"],
      }),
      expect.objectContaining({
        msg: "incident applied",
        version: 3,
        status: "live",
        incidentType: "event_started",
        incidentId: expect.any(String),
      }),
    ]);
  });
});
