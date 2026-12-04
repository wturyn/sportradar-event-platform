import { ConfigError, type ServerConfig } from "./config.js";
import type { AppInstance } from "./types.js";

export type ShutdownState = {
  readonly isShuttingDown: () => boolean;
};

export type RunOptions = {
  readonly config: Pick<ServerConfig, "HOST" | "PORT" | "SHUTDOWN_TIMEOUT_MS">;
  readonly onClose: () => Promise<void>;
};

export const createShutdownState = () => {
  let shuttingDown = false;
  return {
    isShuttingDown: () => shuttingDown,
    begin: () => {
      const first = !shuttingDown;
      shuttingDown = true;
      return first;
    },
  };
};

export const runServer = async (
  app: AppInstance,
  state: ReturnType<typeof createShutdownState>,
  options: RunOptions,
): Promise<void> => {
  const shutdown = async (signal: string): Promise<void> => {
    if (!state.begin()) {
      return;
    }
    app.log.info({ signal }, "shutting down");
    const timer = setTimeout(() => {
      app.log.error("shutdown timeout reached, exiting");
      process.exit(1);
    }, options.config.SHUTDOWN_TIMEOUT_MS);
    timer.unref();
    await app.close();
    await options.onClose();
    clearTimeout(timer);
    app.log.info("shutdown complete");
  };

  for (const signal of ["SIGTERM", "SIGINT"] as const) {
    process.once(signal, () => {
      void shutdown(signal);
    });
  }

  await app.listen({ host: options.config.HOST, port: options.config.PORT });
};

export const exitOnConfigError = <T>(load: () => T): T => {
  try {
    return load();
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
};
