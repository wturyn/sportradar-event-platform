import { Redis } from "ioredis";

export type RedisOptions = {
  readonly url: string;
  readonly onError: (error: Error) => void;
  readonly onReady: () => void;
};

const MAX_RECONNECT_DELAY_MS = 2000;

export const createRedis = (options: RedisOptions): Redis => {
  const redis = new Redis(options.url, {
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 1000,
    commandTimeout: 250,
    retryStrategy: (attempt) => Math.min(attempt * 200, MAX_RECONNECT_DELAY_MS),
  });
  redis.on("error", options.onError);
  redis.on("ready", options.onReady);
  return redis;
};
