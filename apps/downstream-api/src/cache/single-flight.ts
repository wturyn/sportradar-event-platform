export type SingleFlight<T> = {
  readonly run: (key: string, load: () => Promise<T>) => Promise<T>;
  readonly inFlight: () => number;
};

export const createSingleFlight = <T>(): SingleFlight<T> => {
  const pending = new Map<string, Promise<T>>();
  return {
    run: (key, load) => {
      const existing = pending.get(key);
      if (existing !== undefined) {
        return existing;
      }
      const promise = load().finally(() => {
        pending.delete(key);
      });
      pending.set(key, promise);
      return promise;
    },
    inFlight: () => pending.size,
  };
};
