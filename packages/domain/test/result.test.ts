import { describe, expect, expectTypeOf, it } from "vitest";
import { err, ok, orThrow, type Result } from "../src/index.js";

const parseLength = (input: string): Result<number, string> =>
  input === "" ? err("empty") : ok(input.length);

describe("Result", () => {
  it("ok holds a value", () => {
    expect(parseLength("abc")).toEqual({ ok: true, value: 3 });
  });

  it("err holds an error", () => {
    expect(parseLength("")).toEqual({ ok: false, error: "empty" });
  });

  it("narrows by the ok flag", () => {
    const result = parseLength("abc");

    if (result.ok) {
      expectTypeOf(result.value).toEqualTypeOf<number>();
    } else {
      expectTypeOf(result.error).toEqualTypeOf<string>();
    }
  });

  it("orThrow returns the value of ok", () => {
    expect(orThrow(parseLength("abc"))).toBe(3);
  });

  it("orThrow throws for err", () => {
    expect(() => orThrow(parseLength(""))).toThrow('Invariant violated: "empty"');
  });
});
