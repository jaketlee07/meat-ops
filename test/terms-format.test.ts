import { expect, it } from "vitest";
import { formatTerms } from "../src/lib/format.js";

it('AC-0022: terms of 0 days read "Due on receipt", and terms of N days, from 1 to 365, read "Net N"', () => {
  expect(formatTerms(0)).toBe("Due on receipt");
  for (let days = 1; days <= 365; days++) {
    expect(formatTerms(days), `${days} days`).toBe(`Net ${days}`);
  }
});
