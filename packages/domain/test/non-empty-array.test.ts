import { describe, expect, expectTypeOf, it } from "vitest";
import { append, lastOf } from "../src/non-empty-array.js";
import type { NonEmptyArray } from "../src/index.js";

describe("NonEmptyArray", () => {
  it("append to an empty array gives one element", () => {
    expect(append([], { id: 1 })).toEqual([{ id: 1 }]);
  });

  it("append keeps the order", () => {
    expect(append([{ id: 1 }, { id: 2 }], { id: 3 })).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);
  });

  it("append returns a non-empty array type", () => {
    expectTypeOf(append<{ id: number }>).returns.toEqualTypeOf<NonEmptyArray<{ id: number }>>();
  });

  it("lastOf returns the last element", () => {
    expect(lastOf([{ id: 1 }, { id: 2 }])).toEqual({ id: 2 });
    expect(lastOf([{ id: 1 }])).toEqual({ id: 1 });
  });
});
