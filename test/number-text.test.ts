import { performance } from "node:perf_hooks";
import { describe, expect, it } from "vitest";
import { NUMBER_TEXT } from "../src/lib/number-text.js";

// The rule as it stood before review-nits-2026-12, which backtracked on a long
// run of digits that ends in another character.
const BASE_RULE = /^(\d+\.?\d*|\.\d+)$/;
const SYMBOLS = ["0", "1", ".", "-", "a", " "];

function* stringsUpTo(length: number): Generator<string> {
  let level = [""];
  yield "";
  for (let size = 1; size <= length; size++) {
    const next: string[] = [];
    for (const prefix of level) {
      for (const symbol of SYMBOLS) {
        next.push(prefix + symbol);
        yield prefix + symbol;
      }
    }
    level = next;
  }
}

describe("The number rule", () => {
  it("AC-0005: gives the base rule's answer for every string of 0 to 6 characters from 0, 1, a point, a minus, a letter, and a space", () => {
    let count = 0;
    for (const text of stringsUpTo(6)) {
      count++;
      expect(NUMBER_TEXT.test(text), JSON.stringify(text)).toBe(BASE_RULE.test(text));
    }
    // 6^0 + 6^1 + ... + 6^6 strings.
    expect(count).toBe(55_987);
  });

  it("AC-0006: refuses 200,000 digits followed by a letter in under 100 ms", () => {
    const text = `${"1".repeat(200_000)}a`;
    const start = performance.now();
    const accepted = NUMBER_TEXT.test(text);
    const elapsed = performance.now() - start;
    expect(accepted).toBe(false);
    expect(elapsed).toBeLessThan(100);
  });
});
