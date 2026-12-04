import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import {
  applyIncident,
  competitorId,
  orThrow,
  SPORTS,
  type DomainError,
  type Event,
  type Incident,
  type PeriodKind,
  type PeriodState,
  type Result,
  type Sport,
} from "../src/index.js";
import { assertNever } from "../src/assert-never.js";
import { lastOf } from "../src/non-empty-array.js";
import { AWAY, HOME, scheduledEvent } from "./fixtures.js";
import { ended, periodEnded, periodStarted, scored, started } from "./incidents.js";

const STRANGER = orThrow(competitorId("0193a1b2-0000-7000-8000-0000000000ff"));

type Intent =
  | { readonly type: "start" }
  | { readonly type: "score"; readonly who: "home" | "away" | "stranger"; readonly points: number }
  | { readonly type: "endPeriod" }
  | { readonly type: "startPeriod"; readonly kind: PeriodKind; readonly skip: boolean }
  | { readonly type: "end" };

type Step = {
  readonly before: Event;
  readonly snapshot: Event;
  readonly result: Result<Event, DomainError>;
};

const intentArbitrary: fc.Arbitrary<Intent> = fc.oneof(
  { weight: 1, arbitrary: fc.constant({ type: "start" } as const) },
  {
    weight: 20,
    arbitrary: fc.record({
      type: fc.constant("score" as const),
      who: fc.oneof(
        { weight: 10, arbitrary: fc.constantFrom("home" as const, "away" as const) },
        { weight: 1, arbitrary: fc.constant("stranger" as const) },
      ),
      points: fc.oneof(
        { weight: 10, arbitrary: fc.constant(1) },
        { weight: 1, arbitrary: fc.constant(2) },
      ),
    }),
  },
  { weight: 3, arbitrary: fc.constant({ type: "endPeriod" } as const) },
  {
    weight: 3,
    arbitrary: fc.record({
      type: fc.constant("startPeriod" as const),
      kind: fc.constantFrom<PeriodKind>("regular", "regular", "overtime", "shootout"),
      skip: fc.constantFrom(false, false, false, true),
    }),
  },
  { weight: 2, arbitrary: fc.constant({ type: "end" } as const) },
);

const scenarioArbitrary = fc.record({
  sport: fc.constantFrom(...SPORTS),
  intents: fc.array(intentArbitrary, { minLength: 100, maxLength: 600, size: "max" }),
});

const competitorFor = (who: "home" | "away" | "stranger") => {
  switch (who) {
    case "home":
      return HOME;
    case "away":
      return AWAY;
    case "stranger":
      return STRANGER;
    default:
      return assertNever(who);
  }
};

const toIncident = (event: Event, intent: Intent): Incident => {
  switch (intent.type) {
    case "start":
      return started();
    case "score":
      return scored(competitorFor(intent.who), intent.points);
    case "endPeriod":
      return event.status === "live" && event.phase === "playing"
        ? periodEnded(event.currentPeriod.number, event.currentPeriod.kind)
        : periodEnded(1);
    case "startPeriod": {
      const next =
        event.status === "live" && event.phase === "break"
          ? lastOf(event.endedPeriods).number + 1
          : 2;
      return periodStarted(intent.skip ? next + 1 : next, intent.kind);
    }
    case "end":
      return ended();
    default:
      return assertNever(intent);
  }
};

const simulate = (sport: Sport, intents: readonly Intent[]): Step[] => {
  const steps: Step[] = [];
  let event: Event = scheduledEvent({ sport });
  for (const intent of intents) {
    const snapshot = structuredClone(event);
    const result = applyIncident(event, toIncident(event, intent));
    steps.push({ before: event, snapshot, result });
    if (result.ok) {
      event = result.value;
    }
  }
  return steps;
};

const allPeriods = (event: Event): readonly PeriodState[] => {
  switch (event.status) {
    case "scheduled":
      return [];
    case "live":
      return event.phase === "playing"
        ? [...event.endedPeriods, event.currentPeriod]
        : event.endedPeriods;
    case "finished":
      return event.endedPeriods;
    default:
      return assertNever(event);
  }
};

const sumOf = (periods: readonly PeriodState[]) => ({
  home: periods.reduce((total, period) => total + period.score.home, 0),
  away: periods.reduce((total, period) => total + period.score.away, 0),
});

const winsOf = (periods: readonly PeriodState[]) => ({
  home: periods.filter((period) => period.score.home > period.score.away).length,
  away: periods.filter((period) => period.score.away > period.score.home).length,
});

const expectedScore = (event: Exclude<Event, { status: "scheduled" }>) => {
  const periods = allPeriods(event);
  if (event.sport === "volleyball") {
    return winsOf(event.endedPeriods);
  }
  const goals = sumOf(periods.filter((period) => period.kind !== "shootout"));
  const shootout = periods.find((period) => period.kind === "shootout");
  if (event.sport === "ice_hockey" && event.status === "finished" && shootout !== undefined) {
    const shootoutWins = winsOf([shootout]);
    return { home: goals.home + shootoutWins.home, away: goals.away + shootoutWins.away };
  }
  return goals;
};

const STATUS_ORDER = { scheduled: 0, live: 1, finished: 2 } as const;

const acceptedEvents = (steps: readonly Step[]): Event[] =>
  steps.flatMap((step) => (step.result.ok ? [step.result.value] : []));

describe("applyIncident properties", () => {
  test.prop([scenarioArbitrary])(
    "each accepted incident increases the version by exactly 1",
    ({ sport, intents }) => {
      for (const step of simulate(sport, intents)) {
        if (step.result.ok) {
          expect(step.result.value.version).toBe(step.before.version + 1);
        }
      }
    },
  );

  test.prop([scenarioArbitrary])("the status never goes back", ({ sport, intents }) => {
    for (const step of simulate(sport, intents)) {
      if (step.result.ok) {
        expect(STATUS_ORDER[step.result.value.status]).toBeGreaterThanOrEqual(
          STATUS_ORDER[step.before.status],
        );
      }
    }
  });

  test.prop([scenarioArbitrary])(
    "a rejected incident does not change the event",
    ({ sport, intents }) => {
      for (const step of simulate(sport, intents)) {
        if (!step.result.ok) {
          expect(step.before).toEqual(step.snapshot);
        }
      }
    },
  );

  test.prop([scenarioArbitrary])(
    "a finished event rejects every incident",
    ({ sport, intents }) => {
      for (const step of simulate(sport, intents)) {
        if (step.before.status === "finished") {
          expect(step.result.ok).toBe(false);
        }
      }
    },
  );

  test.prop([scenarioArbitrary])(
    "periods are numbered 1, 2, 3, ... with at most one shootout",
    ({ sport, intents }) => {
      for (const event of acceptedEvents(simulate(sport, intents))) {
        const periods = allPeriods(event);
        expect(periods.map((period) => period.number)).toEqual(
          periods.map((_, index) => index + 1),
        );
        expect(periods.filter((period) => period.kind === "shootout").length).toBeLessThanOrEqual(
          1,
        );
      }
    },
  );

  test.prop([scenarioArbitrary])(
    "the event score always follows the sport rules",
    ({ sport, intents }) => {
      for (const event of acceptedEvents(simulate(sport, intents))) {
        if (event.status !== "scheduled") {
          expect(event.score).toEqual(expectedScore(event));
        }
      }
    },
  );

  test.prop([scenarioArbitrary])("sport-specific limits are never broken", ({ sport, intents }) => {
    for (const event of acceptedEvents(simulate(sport, intents))) {
      const periods = allPeriods(event);
      if (event.sport === "volleyball") {
        expect(periods.every((period) => period.kind === "regular")).toBe(true);
        expect(periods.length).toBeLessThanOrEqual(5);
        if (event.status !== "scheduled") {
          expect(Math.max(event.score.home, event.score.away)).toBeLessThanOrEqual(3);
        }
      }
      if (event.sport === "ice_hockey") {
        for (const overtime of periods.filter((period) => period.kind === "overtime")) {
          expect(overtime.score.home + overtime.score.away).toBeLessThanOrEqual(1);
        }
      }
      if (event.status === "finished") {
        const shootout = periods.find((period) => period.kind === "shootout");
        expect(shootout === undefined || shootout.score.home !== shootout.score.away).toBe(true);
      }
    }
  });

  it("the generator reaches the end of matches in every sport", () => {
    const scenarios = fc.sample(scenarioArbitrary, { numRuns: 300, seed: 42 });
    for (const sport of SPORTS) {
      const finished = scenarios
        .filter((scenario) => scenario.sport === sport)
        .filter((scenario) =>
          acceptedEvents(simulate(sport, scenario.intents)).some(
            (event) => event.status === "finished",
          ),
        );
      expect(finished.length).toBeGreaterThan(5);
    }
  });
});
