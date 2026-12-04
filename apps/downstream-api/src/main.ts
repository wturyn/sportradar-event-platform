import { createDatabase } from "@sep/db";
import { createShutdownState, exitOnConfigError, loggerOptions, runServer } from "@sep/http";
import { findEventDto } from "@sep/read-model";
import { sql } from "kysely";
import { buildApp } from "./app.js";
import { createAvailability } from "./cache/availability.js";
import { createEventCache } from "./cache/event-cache.js";
import { createRedis } from "./cache/redis.js";
import { loadConfig } from "./config.js";
import { createCachedEventLoader } from "./events/event-loader.js";

const config = exitOnConfigError(() => loadConfig(process.env));
const shutdown = createShutdownState();

const db = createDatabase({
  connectionString: config.READ_DATABASE_URL,
  onPoolError: (error) => {
    app.log.error({ err: error }, "database connection lost");
  },
});

const redisAvailability = createAvailability({
  onDown: (error) => {
    app.log.warn({ err: error }, "redis unavailable: cache and shared rate limit are bypassed");
  },
  onUp: () => {
    app.log.info("redis available again");
  },
});

const redis = createRedis({
  url: config.REDIS_URL,
  onError: redisAvailability.down,
  onReady: redisAvailability.up,
});

const cache = createEventCache(redis, redisAvailability.down);

const app = buildApp(
  {
    checkDatabase: async () => {
      await sql`SELECT 1`.execute(db);
    },
    isShuttingDown: shutdown.isShuttingDown,
    db,
    loadEvent: createCachedEventLoader(cache, (id) => findEventDto(db, id)),
    rateLimit: {
      redis,
      max: config.RATE_LIMIT_MAX,
      timeWindowMs: config.RATE_LIMIT_WINDOW_MS,
    },
  },
  { logger: loggerOptions(config), trustProxy: config.TRUST_PROXY },
);

await runServer(app, shutdown, {
  config,
  onClose: async () => {
    redis.disconnect();
    await db.destroy();
  },
});
