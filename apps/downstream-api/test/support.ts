import { randomUUID } from "node:crypto";
import { once } from "node:events";
import {
  createDatabase,
  DEMO_COMPETITORS,
  migrateToLatest,
  seedDemoData,
  type Database,
  type EventStatusValue,
} from "@sep/db";
import type { AppInstance } from "@sep/http";
import { findEventDto } from "@sep/read-model";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { RedisContainer, type StartedRedisContainer } from "@testcontainers/redis";
import type { Redis } from "ioredis";
import type { Kysely } from "kysely";
import { buildApp } from "../src/app.js";
import { createEventCache } from "../src/cache/event-cache.js";
import { createRedis } from "../src/cache/redis.js";
import { createCachedEventLoader } from "../src/events/event-loader.js";

export const POSTGRES_IMAGE = "postgres:19.0-alpine";
export const REDIS_IMAGE = "redis:8.12.0-alpine";

export type TestApiOptions = {
  readonly rateLimitMax?: number;
};

export type TestApi = {
  readonly app: AppInstance;
  readonly db: Kysely<Database>;
  readonly redis: Redis;
  readonly redisContainer: StartedRedisContainer;
  readonly databaseCalls: () => number;
  readonly buildInstance: () => Promise<AppInstance>;
  readonly stop: () => Promise<void>;
};

const ignore = () => undefined;

export const startApi = async (options: TestApiOptions = {}): Promise<TestApi> => {
  const [postgres, redisContainer] = await Promise.all([
    new PostgreSqlContainer(POSTGRES_IMAGE).start(),
    new RedisContainer(REDIS_IMAGE).start(),
  ]);
  const db = createDatabase({ connectionString: postgres.getConnectionUri() });
  await migrateToLatest(db);
  await seedDemoData(db);
  const redis = createRedis({
    url: redisContainer.getConnectionUrl(),
    onError: ignore,
    onReady: ignore,
  });
  if (redis.status !== "ready") {
    await once(redis, "ready");
  }
  let calls = 0;
  const loadFromDatabase = (id: string) => {
    calls += 1;
    return findEventDto(db, id);
  };
  const instances: AppInstance[] = [];
  const buildInstance = async () => {
    const instance = buildApp(
      {
        checkDatabase: () => Promise.resolve(),
        isShuttingDown: () => false,
        db,
        loadEvent: createCachedEventLoader(createEventCache(redis, ignore), loadFromDatabase),
        rateLimit: { redis, max: options.rateLimitMax ?? 100_000, timeWindowMs: 60_000 },
      },
      { logger: false },
    );
    await instance.ready();
    instances.push(instance);
    return instance;
  };
  const app = await buildInstance();
  return {
    app,
    db,
    redis,
    redisContainer,
    databaseCalls: () => calls,
    buildInstance,
    stop: async () => {
      await Promise.all(instances.map((instance) => instance.close()));
      redis.disconnect();
      await db.destroy();
      await Promise.all([postgres.stop(), redisContainer.stop()]);
    },
  };
};

const football = DEMO_COMPETITORS.filter((entry) => entry.sport === "football").map(
  (entry) => entry.id,
);

let day = 0;

export const insertEvent = async (
  db: Kysely<Database>,
  status: EventStatusValue,
  version = 1,
): Promise<string> => {
  const id = randomUUID();
  day += 1;
  const started = status !== "scheduled";
  await db
    .insertInto("events")
    .values({
      id,
      sport: "football",
      home_competitor_id: football[0] ?? "",
      away_competitor_id: football[1] ?? "",
      competition_id: null,
      start_time: new Date(Date.UTC(2025, 0, day, 18)),
      venue: null,
      status,
      current_period: started ? 1 : null,
      current_period_kind: started ? "regular" : null,
      phase: status === "live" ? "playing" : null,
      version,
    })
    .execute();
  return id;
};
