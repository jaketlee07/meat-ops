import { inspect } from "node:util";
import { describe, expect, it, vi } from "vitest";
import {
  decideAdjustment,
  type AdjustmentAfter,
  type AdjustmentDeps,
  type AdjustmentSnapshot,
} from "../src/app/receiving/adjust-lot.js";
import { RpcError, type Lot } from "../src/lib/rpc.js";

// Every case types this note, and no log line may hold it (AC-0048).
const NOTE = "trim bin 7731";
const fields = { lbs: "40", reason: "waste", note: ` ${NOTE} ` };

const snapshot: AdjustmentSnapshot = {
  lot: {
    lotNumber: "L-2",
    productId: "raw-1",
    costText: "3.0000",
    weightText: "100.000",
    unitCost: 3,
    weightLbs: 100,
    remainingLbs: 100,
    voidedAt: null,
  },
  stock: { balance: { qtyOnHand: 200, movingAvgCost: 2.5 }, nonVoidReceipts: 2 },
  prices: [],
};
const afterSnapshot: AdjustmentAfter = {
  lot: { ...snapshot.lot, remainingLbs: 40 },
  stock: { balance: { qtyOnHand: 140, movingAvgCost: 2.2857 }, nonVoidReceipts: 2 },
  prices: [],
  reason: "waste",
  note: NOTE,
};
const lot = { id: "lot-b", lot_number: "L-2", product_id: "raw-1" } as Lot;

async function neverCalled(): Promise<never> {
  throw new Error("must not be called");
}

function deps(overrides: Partial<AdjustmentDeps<null>> = {}): AdjustmentDeps<null> {
  return {
    caller: async () => ({ status: "operator", client: null }),
    readBefore: async () => snapshot,
    write: async () => lot,
    readAfter: async () => afterSnapshot,
    ...overrides,
  };
}

// An engine refusal as the rpc layer raises it.
const refused = (text: string, code = "P0001") => new RpcError(`adjustLot failed: adjust_lot: ${text}`, code);

type ConsoleMethods = Record<string, (...args: unknown[]) => void>;
const CONSOLE = console as unknown as ConsoleMethods;
// Every console method but error: trace, dir, table, assert, and the rest write to the log too.
const OTHER_METHODS = Object.keys(console).filter((name) => name !== "error" && typeof CONSOLE[name] === "function");

// Runs the decision with every console method spied and returns the state and every logged line.
// A log is one string through console.error: any other method, a second argument, or the note
// in any argument fails the case.
async function decide(overrides: Partial<AdjustmentDeps<null>>, typed = fields) {
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const others = OTHER_METHODS.map((name) => vi.spyOn(CONSOLE, name).mockImplementation(() => {}));
  const spies = [errors, ...others];
  try {
    const state = await decideAdjustment("lot-b", typed, deps(overrides));
    for (const call of spies.flatMap((spy) => spy.mock.calls)) {
      for (const arg of call) expect(inspect(arg, { depth: 8 })).not.toContain(NOTE);
    }
    for (const other of others) expect(other).not.toHaveBeenCalled();
    for (const call of errors.mock.calls) {
      expect(call).toHaveLength(1);
      expect(typeof call[0]).toBe("string");
    }
    return { state, lines: errors.mock.calls.map((call) => call[0] as string) };
  } finally {
    for (const spy of spies) spy.mockRestore();
  }
}

it("the log check spies on the console methods that write beside console.error", () => {
  expect(OTHER_METHODS).toEqual(expect.arrayContaining(["warn", "info", "log", "debug", "trace", "dir", "table", "assert"]));
});

describe("AC-0045, AC-0046, AC-0047: the caller is settled before any read or write", () => {
  it("an ended session is told to sign in again, and nothing is logged", async () => {
    const { state, lines } = await decide({ caller: async () => ({ status: "ended" }), readBefore: neverCalled, write: neverCalled });
    expect(state).toEqual({ status: "refused", message: "You're signed out. Sign in again to adjust this lot." });
    expect(lines).toEqual([]);
  });

  it("a signed-in account that is not an operator gets the account message, and nothing is logged", async () => {
    const { state, lines } = await decide({ caller: async () => ({ status: "not-operator" }), readBefore: neverCalled, write: neverCalled });
    expect(state).toEqual({
      status: "refused",
      message: "The lot wasn't adjusted. This account isn't allowed to use Meat Ops.",
    });
    expect(lines).toEqual([]);
  });

  it("a caller check that failed reads as a failure before the write", async () => {
    const { state, lines } = await decide({
      caller: async () => ({ status: "failed", error: new Error("getClaims failed: fetch failed") }),
      readBefore: neverCalled,
      write: neverCalled,
    });
    expect(state).toEqual({ status: "refused", message: "The lot wasn't adjusted. Try again in a moment." });
    expect(lines).toEqual(["adjustLot failed at before-write: getClaims failed: fetch failed"]);
  });
});

describe("AC-0024: fields that break a rule give its message and nothing is written", () => {
  it.each([
    [{ lbs: "", reason: "waste", note: "" }, { lbs: "Enter the lbs left, like 480 or 32.5." }],
    [{ lbs: "40.0001", reason: "waste", note: "" }, { lbs: "Use at most 3 decimal places for lbs left." }],
    [{ lbs: "40", reason: "", note: "" }, { reason: "Choose a reason." }],
    [{ lbs: "40", reason: "waste", note: `${NOTE}${"a".repeat(500)}` }, { note: "Keep the note to 500 characters or fewer." }],
  ])("case %#", async (typed, errors) => {
    const { state, lines } = await decide({ readBefore: neverCalled, write: neverCalled }, typed);
    expect(state).toEqual({ status: "invalid", errors });
    expect(lines).toEqual([]);
  });
});

describe("AC-0045, AC-0047: a failure before the write", () => {
  it("a read that throws", async () => {
    const { state, lines } = await decide({
      readBefore: async () => {
        throw new Error("getLotFigures failed: fetch failed");
      },
      write: neverCalled,
    });
    expect(state).toEqual({ status: "refused", message: "The lot wasn't adjusted. Try again in a moment." });
    expect(lines).toEqual(["adjustLot failed at before-write: getLotFigures failed: fetch failed"]);
  });

  it("a lot that is not found", async () => {
    const { state, lines } = await decide({ readBefore: async () => null, write: neverCalled });
    expect(state).toEqual({ status: "refused", message: "The lot wasn't adjusted. Try again in a moment." });
    expect(lines).toEqual(["adjustLot failed at before-write: the lot was not found"]);
  });
});

describe("AC-0040, AC-0045, AC-0047: the write", () => {
  it("the parsed fields reach the write, the note trimmed", async () => {
    const write = vi.fn(async () => lot);
    await decide({ write });
    expect(write).toHaveBeenCalledWith(null, "lot-b", { newRemainingLbs: 40, reason: "waste", note: NOTE });
  });

  it("the range refusal is a message under the lbs field, logged", async () => {
    const { state, lines } = await decide({
      write: async () => {
        throw refused("invalid new remaining lbs 150, must be from 0 to 60.000");
      },
      readAfter: neverCalled,
    });
    expect(state).toEqual({ status: "invalid", errors: { lbs: "Lbs left must be from 0 to 60 lbs for this lot." } });
    expect(lines).toEqual([
      "adjustLot failed at write: adjustLot failed: adjust_lot: invalid new remaining lbs 150, must be from 0 to 60.000 (code P0001)",
    ]);
  });

  it("the void refusal", async () => {
    const { state, lines } = await decide({
      write: async () => {
        throw refused("lot 6f9619ff-8b86-4011-b42d-00c04fc964ff is already void");
      },
      readAfter: neverCalled,
    });
    expect(state).toEqual({
      status: "refused",
      message: "The lot wasn't adjusted. This receipt is void. Reload to see the latest stock.",
    });
    expect(lines).toEqual([
      "adjustLot failed at write: adjustLot failed: adjust_lot: lot 6f9619ff-8b86-4011-b42d-00c04fc964ff is already void (code P0001)",
    ]);
  });

  it("a 42501 from the write", async () => {
    const { state, lines } = await decide({
      write: async () => {
        throw refused("not allowed (caller is not an operator)", "42501");
      },
      readAfter: neverCalled,
    });
    expect(state).toEqual({
      status: "refused",
      message: "The lot wasn't adjusted. This account isn't allowed to use Meat Ops.",
    });
    expect(lines).toEqual([
      "adjustLot failed at write: adjustLot failed: adjust_lot: not allowed (caller is not an operator) (code 42501)",
    ]);
  });

  it("any other database refusal gives the database's reason", async () => {
    const { state, lines } = await decide({
      write: async () => {
        throw new RpcError("adjustLot failed: canceling statement due to statement timeout", "57014");
      },
      readAfter: neverCalled,
    });
    expect(state).toEqual({
      status: "refused",
      message: "The lot wasn't adjusted. canceling statement due to statement timeout. Reload to see the latest stock.",
    });
    expect(lines).toEqual(["adjustLot failed at write: adjustLot failed: canceling statement due to statement timeout (code 57014)"]);
  });

  it("a write with no answer", async () => {
    const { state, lines } = await decide({
      write: async () => {
        throw new RpcError("adjustLot failed: TypeError: fetch failed", "");
      },
      readAfter: neverCalled,
    });
    expect(state).toEqual({
      status: "refused",
      message: "The lot may not have been adjusted. Reload this page to see whether it was.",
    });
    expect(lines).toEqual(["adjustLot failed at write: adjustLot failed: TypeError: fetch failed"]);
  });

  it("a write that returns no row", async () => {
    const { state, lines } = await decide({ write: async () => null as unknown as Lot, readAfter: neverCalled });
    expect(state).toEqual({
      status: "refused",
      message: "The lot may not have been adjusted. Reload this page to see whether it was.",
    });
    expect(lines).toEqual(["adjustLot failed at write: the write returned no lot"]);
  });
});

describe("AC-0047, AC-0049: after the write", () => {
  it("a success returns the figures before and after, and logs nothing", async () => {
    const { state, lines } = await decide({});
    expect(state).toEqual({
      status: "adjusted",
      lotNumber: "L-2",
      details: { before: snapshot, after: afterSnapshot },
    });
    expect(lines).toEqual([]);
  });

  it("a read after the write that fails still reads as adjusted, with no details", async () => {
    const { state, lines } = await decide({
      readAfter: async () => {
        throw new Error("getLatestAdjustment failed: permission denied for table lot_adjustments");
      },
    });
    expect(state).toEqual({ status: "adjusted", lotNumber: "L-2", details: null });
    expect(lines).toEqual([
      "adjustLot: reading the details after the write failed: getLatestAdjustment failed: permission denied for table lot_adjustments",
    ]);
  });
});
