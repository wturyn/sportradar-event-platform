export type Availability = {
  readonly down: (error: unknown) => void;
  readonly up: () => void;
};

export type AvailabilityListeners = {
  readonly onDown: (error: unknown) => void;
  readonly onUp: () => void;
};

export const createAvailability = (listeners: AvailabilityListeners): Availability => {
  let state: "unknown" | "up" | "down" = "unknown";
  return {
    down: (error) => {
      if (state !== "down") {
        state = "down";
        listeners.onDown(error);
      }
    },
    up: () => {
      const wasDown = state === "down";
      state = "up";
      if (wasDown) {
        listeners.onUp();
      }
    },
  };
};
