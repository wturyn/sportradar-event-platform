import { describe, expect, it } from "vitest";
import type { Incident } from "../src/index.js";
import { AWAY, HOME, scheduledEvent } from "./fixtures.js";
import {
  ended,
  periodEnded,
  periodStarted,
  play,
  playOrThrow,
  scored,
  started,
} from "./incidents.js";

const repeat = (count: number, incident: () => Incident): Incident[] =>
  Array.from({ length: count }, incident);

const set = (number: number, home: number, away: number): Incident[] => [
  ...(number === 1 ? [] : [periodStarted(number)]),
  ...repeat(home, () => scored(HOME)),
  ...repeat(away, () => scored(AWAY)),
  periodEnded(number),
];

describe("full matches", () => {
  it("football: 2:1 in regular time", () => {
    const event = playOrThrow(scheduledEvent({ sport: "football" }), [
      started(),
      scored(HOME),
      periodEnded(1),
      periodStarted(2),
      scored(AWAY),
      scored(HOME),
      periodEnded(2),
      ended(),
    ]);

    expect(event).toMatchObject({ status: "finished", score: { home: 2, away: 1 } });
  });

  it("football: 1:1 after extra time, 4:3 on penalties", () => {
    const event = playOrThrow(scheduledEvent({ sport: "football" }), [
      started(),
      scored(HOME),
      periodEnded(1),
      periodStarted(2),
      scored(AWAY),
      periodEnded(2),
      periodStarted(3, "overtime"),
      periodEnded(3, "overtime"),
      periodStarted(4, "overtime"),
      periodEnded(4, "overtime"),
      periodStarted(5, "shootout"),
      ...repeat(4, () => scored(HOME)),
      ...repeat(3, () => scored(AWAY)),
      periodEnded(5, "shootout"),
      ended(),
    ]);

    expect(event).toMatchObject({
      status: "finished",
      score: { home: 1, away: 1 },
      endedPeriods: [{}, {}, {}, {}, { kind: "shootout", score: { home: 4, away: 3 } }],
    });
  });

  it("ice hockey: 2:2 after overtime, shootout winner gets one goal", () => {
    const event = playOrThrow(scheduledEvent({ sport: "ice_hockey" }), [
      started(),
      scored(HOME),
      periodEnded(1),
      periodStarted(2),
      scored(AWAY),
      periodEnded(2),
      periodStarted(3),
      scored(HOME),
      scored(AWAY),
      periodEnded(3),
      periodStarted(4, "overtime"),
      periodEnded(4, "overtime"),
      periodStarted(5, "shootout"),
      scored(AWAY),
      periodEnded(5, "shootout"),
      ended(),
    ]);

    expect(event).toMatchObject({ status: "finished", score: { home: 2, away: 3 } });
  });

  it("ice hockey: a second goal in overtime is rejected", () => {
    const result = play(scheduledEvent({ sport: "ice_hockey" }), [
      started(),
      periodEnded(1),
      periodStarted(2),
      periodEnded(2),
      periodStarted(3),
      periodEnded(3),
      periodStarted(4, "overtime"),
      scored(HOME),
      scored(HOME),
    ]);

    expect(result).toMatchObject({ ok: false, error: { code: "INVALID_TRANSITION" } });
  });

  it("volleyball: 3:1 in sets", () => {
    const event = playOrThrow(scheduledEvent({ sport: "volleyball" }), [
      started(),
      ...set(1, 25, 20),
      ...set(2, 22, 25),
      ...set(3, 25, 23),
      ...set(4, 26, 24),
      ended(),
    ]);

    expect(event).toMatchObject({ status: "finished", score: { home: 3, away: 1 } });
  });

  it("volleyball: a set cannot end at 25:24", () => {
    const result = play(scheduledEvent({ sport: "volleyball" }), [started(), ...set(1, 25, 24)]);

    expect(result).toMatchObject({ ok: false, error: { code: "PERIOD_NOT_COMPLETE" } });
  });
});
