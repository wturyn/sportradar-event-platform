import { describe, expect, it, vi } from "vitest";
import { createAvailability } from "../src/cache/availability.js";

const setup = () => {
  const onDown = vi.fn<(error: unknown) => void>();
  const onUp = vi.fn<() => void>();
  return { availability: createAvailability({ onDown, onUp }), onDown, onUp };
};

describe("createAvailability", () => {
  it("reports many failures in a row only once", () => {
    const { availability, onDown } = setup();

    for (let failure = 0; failure < 1000; failure += 1) {
      availability.down(new Error("ECONNREFUSED"));
    }

    expect(onDown).toHaveBeenCalledTimes(1);
  });

  it("reports the recovery once, and a new failure after it", () => {
    const { availability, onDown, onUp } = setup();

    availability.down(new Error("first"));
    availability.up();
    availability.up();
    availability.down(new Error("second"));

    expect(onUp).toHaveBeenCalledTimes(1);
    expect(onDown).toHaveBeenCalledTimes(2);
  });

  it("does not report a recovery at the first connection", () => {
    const { availability, onUp } = setup();

    availability.up();

    expect(onUp).not.toHaveBeenCalled();
  });
});
