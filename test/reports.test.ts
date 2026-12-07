import { expect, it } from "vitest";
import { getRawCostReport, reportPeriod } from "../src/lib/reports.js";
import type { TypedClient } from "../src/lib/supabase.js";

// The period is worked out from the address and the app's today, and the read's check of a
// row needs only a stand-in client, so these cases need no stack.

it("AC-0017: with no dates in the address, the period runs from the first of the app's month to the app's today", () => {
  expect(reportPeriod({}, "2026-12-06").period).toEqual({ from: "2026-12-01", to: "2026-12-06" });
  expect(reportPeriod({}, "2026-12-01").period).toEqual({ from: "2026-12-01", to: "2026-12-01" });
});

it("AC-0018: a date that is not a real YYYY-MM-DD date from year 100 to 9999, an empty one, or From after To is refused", () => {
  const today = "2026-12-06";
  const refused: Record<string, string | string[]>[] = [
    { from: "2026-02-30" },
    { to: "2026-13-01" },
    { from: "12/01/2026" },
    { from: "0099-12-01" },
    { from: "2026-11-15", to: "" },
    { from: "", to: "2026-12-06" },
    { from: "2026-12-01", to: "2026-11-30" },
    { from: "2026-12-07" },
    // The address repeats a name: no one value is the date.
    { from: ["2026-12-01", "2026-12-02"] },
  ];
  for (const address of refused) {
    expect(reportPeriod(address, today).period, JSON.stringify(address)).toBeNull();
  }
  expect(reportPeriod({ from: "0100-01-01", to: "9999-12-31" }, today).period).toEqual({
    from: "0100-01-01",
    to: "9999-12-31",
  });
});

it("on a refused period each field holds its address date when it is one, empty when it is not, and its default when absent", () => {
  expect(reportPeriod({ from: "2026-02-30", to: "2026-11-30" }, "2026-12-06").fields).toEqual({
    from: "",
    to: "2026-11-30",
  });
  expect(reportPeriod({ from: "2026-12-07" }, "2026-12-06").fields).toEqual({ from: "2026-12-07", to: "2026-12-06" });
});

it("AC-0019: when only one of from and to is in the address, the other takes its default", () => {
  expect(reportPeriod({ from: "2026-11-15" }, "2026-12-06").period).toEqual({ from: "2026-11-15", to: "2026-12-06" });
  expect(reportPeriod({ to: "2026-12-03" }, "2026-12-06").period).toEqual({ from: "2026-12-01", to: "2026-12-03" });
});

// A stand-in client whose one page holds the given rows.
function clientWith(rows: Record<string, unknown>[]): TypedClient {
  const reads = { order: () => reads, range: async () => ({ data: rows, error: null, count: rows.length }) };
  return { rpc: () => reads } as unknown as TypedClient;
}

const PERIOD = { from: "2026-12-01", to: "2026-12-06" };

it("the read turns a product with receipts into a line whose lowest and highest each keep their own cost, vendor, and date, and one without into a line with no figures", async () => {
  const withReceipts = {
    product_id: "00000000-0000-0000-0000-000000000001",
    code: "RAW-ONE",
    description: "Test raw one",
    receipts: 3,
    lbs_received: 1100,
    average_paid: 1.7801,
    lowest_paid: 1.68,
    lowest_vendor: "Low Test Packers",
    lowest_received: "2026-12-03",
    highest_paid: 1.8125,
    highest_vendor: "High Test Packers",
    highest_received: "2026-12-02",
  };
  const without = {
    product_id: "00000000-0000-0000-0000-000000000002",
    code: "RAW-TWO",
    description: "Test raw two",
    receipts: 0,
    lbs_received: 0,
    average_paid: null,
    lowest_paid: null,
    lowest_vendor: null,
    lowest_received: null,
    highest_paid: null,
    highest_vendor: null,
    highest_received: null,
  };
  expect(await getRawCostReport(clientWith([withReceipts, without]), PERIOD)).toEqual([
    {
      productId: withReceipts.product_id,
      code: "RAW-ONE",
      description: "Test raw one",
      figures: {
        receipts: 3,
        lbsReceived: 1100,
        averagePaid: 1.7801,
        lowest: { cost: 1.68, vendor: "Low Test Packers", received: "2026-12-03" },
        highest: { cost: 1.8125, vendor: "High Test Packers", received: "2026-12-02" },
      },
    },
    { productId: without.product_id, code: "RAW-TWO", description: "Test raw two", figures: null },
  ]);
});

it("a product with a period receipt but a missing figure fails the read instead of showing a gap", async () => {
  const row = {
    product_id: "00000000-0000-0000-0000-000000000001",
    code: "RAW-GAP",
    description: "Test raw with a gap",
    receipts: 1,
    lbs_received: 100,
    average_paid: 1.5,
    lowest_paid: 1.5,
    lowest_vendor: "Test Packers",
    lowest_received: "2026-12-03",
    highest_paid: 1.5,
    highest_vendor: null,
    highest_received: "2026-12-03",
  };
  await expect(getRawCostReport(clientWith([row]), PERIOD)).rejects.toThrow(
    /^getRawCostReport failed: the database sent a row without a required column$/,
  );
});
