import { afterEach, expect, it, vi } from "vitest";
import { decideLaborRate, type LaborRateDeps } from "../src/app/pricing/save-labor-rate.js";
import { RpcError, type LaborRate } from "../src/lib/rpc.js";

// The Labor rate section's save step (docs/specs/labor-cost-per-batch), driven with a
// fake caller and a fake write, as test/save-change.test.ts drives the price save.

const operator = async () => ({ status: "operator" as const, client: null });

function stored(rate: number): LaborRate {
  return { id: true, rate_per_hour: rate, updated_at: "2026-12-06T00:00:00Z" };
}

// A write that records each call it gets.
function recordingWrite(answer: (rate: number) => Promise<LaborRate>) {
  const calls: number[] = [];
  const write: LaborRateDeps<null>["write"] = async (_client, rate) => {
    calls.push(rate);
    return answer(rate);
  };
  return { calls, write };
}

function silence() {
  return vi.spyOn(console, "error").mockImplementation(() => {});
}

afterEach(() => vi.restoreAllMocks());

// Each case's one server log line, or null when the step logs nothing.
it.each([
  ["an ended session", { status: "ended" } as const, "You're signed out. Sign in again to save the labor rate.", null],
  [
    "a signed-in non-operator",
    { status: "not-operator" } as const,
    "The labor rate wasn't saved. This account isn't allowed to use Meat Ops.",
    null,
  ],
  [
    "a caller check with no usable answer",
    { status: "failed", error: new Error("fetch failed") } as const,
    "The labor rate wasn't saved. Try again in a moment.",
    "saveLaborRate failed at before-write: fetch failed",
  ],
])("AC-0035: given abc, %s gets its own message, not the rate rule's, and set_labor_rate is not called", async (_who, outcome, message, logLine) => {
  const log = silence();
  const { calls, write } = recordingWrite(async (rate) => stored(rate));
  expect(await decideLaborRate("abc", { caller: async () => outcome, write })).toEqual({ status: "refused", message });
  expect(calls).toEqual([]);
  expect(log.mock.calls.map((call) => call[0])).toEqual(logLine === null ? [] : [logLine]);
});

it("AC-0035: an operator's abc gets the rate rule's message, and set_labor_rate is not called", async () => {
  const { calls, write } = recordingWrite(async (rate) => stored(rate));
  expect(await decideLaborRate("abc", { caller: operator, write })).toEqual({
    status: "invalid",
    fieldError: "Enter the labor rate per hour, like 18.50.",
  });
  expect(calls).toEqual([]);
});

it("AC-0026: an operator's 20 is written once and saved as 20", async () => {
  const { calls, write } = recordingWrite(async (rate) => stored(rate));
  expect(await decideLaborRate("20", { caller: operator, write })).toEqual({
    status: "saved",
    message: "Labor rate saved.",
    ratePerHour: 20,
  });
  expect(calls).toEqual([20]);
});

it("AC-0028: a refusal from the database shows The labor rate wasn't saved. followed by the reason", async () => {
  const log = silence();
  const { write } = recordingWrite(async () => {
    throw new RpcError("setLaborRate failed: set_labor_rate: invalid rate, must be below 1000", "P0001");
  });
  expect(await decideLaborRate("20", { caller: operator, write })).toEqual({
    status: "refused",
    message: "The labor rate wasn't saved. invalid rate, must be below 1000",
  });
  expect(log.mock.calls.map((call) => call[0])).toEqual([
    "saveLaborRate failed at write: setLaborRate failed: set_labor_rate: invalid rate, must be below 1000 (code P0001)",
  ]);
});

it("AC-0028: a not-allowed refusal from the write gets the not-allowed text", async () => {
  const log = silence();
  const { write } = recordingWrite(async () => {
    throw new RpcError("setLaborRate failed: not allowed (caller is not an operator)", "42501");
  });
  expect(await decideLaborRate("20", { caller: operator, write })).toEqual({
    status: "refused",
    message: "The labor rate wasn't saved. This account isn't allowed to use Meat Ops.",
  });
  expect(log.mock.calls.map((call) => call[0])).toEqual([
    "saveLaborRate failed at write: setLaborRate failed: not allowed (caller is not an operator) (code 42501)",
  ]);
});

it("AC-0039: a write that throws with no answer says the rate may not have been saved", async () => {
  const log = silence();
  const { write } = recordingWrite(async () => {
    throw new Error("setLaborRate failed: fetch failed");
  });
  expect(await decideLaborRate("20", { caller: operator, write })).toEqual({
    status: "refused",
    message: "The labor rate may not have been saved. Reload this page to see the rate.",
  });
  expect(log.mock.calls.map((call) => call[0])).toEqual(["saveLaborRate failed at write: setLaborRate failed: fetch failed"]);
});

it("AC-0039: a write that resolves with no row says the rate may not have been saved", async () => {
  const log = silence();
  const { write } = recordingWrite(async () => null as unknown as LaborRate);
  expect(await decideLaborRate("20", { caller: operator, write })).toEqual({
    status: "refused",
    message: "The labor rate may not have been saved. Reload this page to see the rate.",
  });
  expect(log.mock.calls.map((call) => call[0])).toEqual(["saveLaborRate failed at write: the write returned no rate"]);
});
