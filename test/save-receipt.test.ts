import { expect, it, vi } from "vitest";
import {
  decideReceiptSave,
  decideReceiptVoid,
  type ReceiptReadyToWrite,
  type ReceiptSaveDeps,
  type ReceiptVoidDeps,
} from "../src/app/receiving/save-receipt.js";
import { readLocation } from "../src/lib/location-input.js";
import { RpcError, type Lot } from "../src/lib/rpc.js";

const ready: ReceiptReadyToWrite = {
  ok: true,
  input: { productCode: "RAW-TOM", vendorId: "v1", weightLbs: 500, unitCost: 1.85, receivedDate: "2026-10-08" },
  product: { id: "p1", code: "RAW-TOM", description: "Turkey Drums TOM (raw)" },
  stockBefore: { balance: { qtyOnHand: 1000, movingAvgCost: 1.8 }, nonVoidReceipts: 2 },
  pricesBefore: [],
  vendors: [{ id: "v1", name: "Acme Foods" }],
};

const lot = {
  id: "lot-1",
  lot_number: "L-0003",
  vendor_id: "v1",
  received_date: "2026-10-08",
  weight_lbs: 500,
  unit_cost: 1.85,
} as Lot;

function saveDeps(overrides: Partial<ReceiptSaveDeps<null>>): ReceiptSaveDeps<null> {
  return {
    caller: async () => ({ status: "operator", client: null }),
    readBefore: async () => ready,
    listLocations: async () => {
      throw new Error("a save with no location reads no location list");
    },
    write: async () => lot,
    readAfter: async () => ({
      stockAfter: { balance: { qtyOnHand: 1500, movingAvgCost: 1.8167 }, nonVoidReceipts: 3 },
      pricesAfter: [],
    }),
    ...overrides,
  };
}

function voidDeps(write: ReceiptVoidDeps<null>["write"]): ReceiptVoidDeps<null> {
  return { caller: async () => ({ status: "operator", client: null }), write };
}

// Runs a decision with console.error captured, and returns its result and every line it logged.
async function logged<T>(run: () => Promise<T>): Promise<{ result: T; lines: unknown[][] }> {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const result = await run();
    return { result, lines: [...spy.mock.calls] };
  } finally {
    spy.mockRestore();
  }
}

// STUB: AC-0001
it("AC-0001, AC-0005: a read after the write fails, so the save carries the written lot and no totals, and logs the failed read", async () => {
  const { result, lines } = await logged(() =>
    decideReceiptSave(
      new FormData(),
      saveDeps({
        readAfter: async () => {
          throw new Error("getStock failed: fetch failed\nother side closed");
        },
      }),
    ),
  );
  expect(result).toEqual({
    status: "saved",
    lot: {
      lotNumber: "L-0003",
      productCode: "RAW-TOM",
      productDescription: "Turkey Drums TOM (raw)",
      vendorName: "Acme Foods",
      receivedDate: "2026-10-08",
      weightLbs: 500,
      unitCost: 1.85,
    },
    totals: null,
  });
  expect(lines).toEqual([
    ["saveReceipt: reading the totals after the write failed: getStock failed: fetch failed\nother side closed"],
  ]);
});

// STUB: AC-0002
it("AC-0002, AC-0005: the engine refuses the write as not allowed, so the save says this account isn't allowed and logs the write stage", async () => {
  const { result, lines } = await logged(() =>
    decideReceiptSave(
      new FormData(),
      saveDeps({
        write: async () => {
          throw new RpcError("receiveLot failed: permission denied for function receive_lot", "42501");
        },
      }),
    ),
  );
  expect(result).toEqual({
    status: "refused",
    message: "The receipt wasn't saved. This account isn't allowed to use Meat Ops.",
  });
  expect(lines).toEqual([
    ["saveReceipt failed at write: receiveLot failed: permission denied for function receive_lot (code 42501)"],
  ]);
});

// STUB: AC-0003
it("AC-0003, AC-0005: the write gets no answer, so the save may have happened and the log names the write stage", async () => {
  const { result, lines } = await logged(() =>
    decideReceiptSave(
      new FormData(),
      saveDeps({
        write: async () => {
          throw new RpcError("receiveLot failed: TypeError: fetch failed", "");
        },
      }),
    ),
  );
  expect(result).toEqual({
    status: "refused",
    message: "The receipt may not have been saved. Reload this page and check Recent receipts before saving again.",
  });
  expect(lines).toEqual([["saveReceipt failed at write: receiveLot failed: TypeError: fetch failed"]]);
});

// STUB: AC-0004
it("AC-0004, AC-0005: the void's write gets no answer, so the void may have happened and the log names the write stage", async () => {
  const { result, lines } = await logged(() =>
    decideReceiptVoid(
      "lot-1",
      "Entered twice",
      voidDeps(async () => {
        throw new RpcError("voidReceipt failed: TypeError: fetch failed", "");
      }),
    ),
  );
  expect(result).toEqual({
    status: "refused",
    message: "The receipt may not have been voided. Reload this page to see whether it was.",
  });
  expect(lines).toEqual([["voidReceipt failed at write: voidReceipt failed: TypeError: fetch failed"]]);
});

it("AC-0001: the saved receipt carries the lot the engine wrote, not the form's values", async () => {
  const written = { ...lot, vendor_id: "v2", received_date: "2026-10-07", weight_lbs: 499.5, unit_cost: 1.9 } as Lot;
  const { result } = await logged(() =>
    decideReceiptSave(
      new FormData(),
      saveDeps({
        readBefore: async () => ({ ...ready, vendors: [...ready.vendors, { id: "v2", name: "Bayside Meats" }] }),
        write: async () => written,
        readAfter: async () => {
          throw new Error("getStock failed: fetch failed");
        },
      }),
    ),
  );
  expect(result).toEqual({
    status: "saved",
    lot: {
      lotNumber: "L-0003",
      productCode: "RAW-TOM",
      productDescription: "Turkey Drums TOM (raw)",
      vendorName: "Bayside Meats",
      receivedDate: "2026-10-07",
      weightLbs: 499.5,
      unitCost: 1.9,
    },
    totals: null,
  });
});

// ---- lot-location-at-entry: the posted location ----

const COOLER_A = { id: "c0a1b2c3-0000-4000-8000-00000000000a", name: "Cooler A" };
const UNKNOWN_LOCATION_REFUSAL =
  "The receipt wasn't saved. That location doesn't exist. Reload to see the latest locations.";

it("lot-location-at-entry AC-0021: a location value the list does not hold, an id or not, is refused with no write call", async () => {
  for (const value of ["9f1c2a9e-0b7d-4c2e-9a51-3d8e7f40b2c6", "not an id"]) {
    const write = vi.fn(async () => lot);
    const result = await decideReceiptSave(
      new FormData(),
      saveDeps({ listLocations: async () => [COOLER_A], write }),
      value,
    );
    expect(result).toEqual({ status: "refused", message: UNKNOWN_LOCATION_REFUSAL });
    expect(write).not.toHaveBeenCalled();
  }
});

it("lot-location-at-entry: a held location reaches the write with its id, and the saved result names it", async () => {
  const write = vi.fn(async () => lot);
  const result = await decideReceiptSave(
    new FormData(),
    saveDeps({ listLocations: async () => [COOLER_A], write }),
    COOLER_A.id,
  );
  expect(write).toHaveBeenCalledWith(null, ready, COOLER_A.id);
  expect(result).toMatchObject({ status: "saved", location: "Cooler A" });
});

it("lot-location-at-entry: a blank location reads no list, reaches the write with none, and saves with no location", async () => {
  const write = vi.fn(async () => lot);
  // saveDeps' location list throws if it is read.
  const result = await decideReceiptSave(new FormData(), saveDeps({ write }), null);
  expect(write).toHaveBeenCalledWith(null, ready, null);
  expect(result.status).toBe("saved");
  expect(result).not.toHaveProperty("location");
});

it("lot-location-at-entry: a location list read that fails is a before-write failure, with no write call", async () => {
  const write = vi.fn(async () => lot);
  const { result, lines } = await logged(() =>
    decideReceiptSave(
      new FormData(),
      saveDeps({
        listLocations: async () => {
          throw new Error("listLocations failed: fetch failed");
        },
        write,
      }),
      COOLER_A.id,
    ),
  );
  expect(result).toEqual({ status: "refused", message: "The receipt wasn't saved. Try again in a moment." });
  expect(write).not.toHaveBeenCalled();
  expect(lines).toEqual([["saveReceipt failed at before-write: listLocations failed: fetch failed"]]);
});

it("lot-location-at-entry AC-0021: a posted location part that is not text is refused with no write call", async () => {
  const formData = new FormData();
  formData.set("location", new Blob([COOLER_A.id]), "location.txt");
  const write = vi.fn(async () => lot);
  const result = await decideReceiptSave(
    formData,
    saveDeps({ listLocations: async () => [COOLER_A], write }),
    readLocation(formData),
  );
  expect(result).toEqual({ status: "refused", message: UNKNOWN_LOCATION_REFUSAL });
  expect(write).not.toHaveBeenCalled();
});

it("lot-location-at-entry: a posted text value is read as it was sent, and none from a blank field, a missing one, or a post that is not form data", () => {
  const chosen = new FormData();
  chosen.set("location", COOLER_A.id);
  expect(readLocation(chosen)).toBe(COOLER_A.id);
  const blank = new FormData();
  blank.set("location", "");
  expect(readLocation(blank)).toBeNull();
  expect(readLocation(new FormData())).toBeNull();
  // A forged post can carry any value; the save then settles the caller first, as before this field.
  expect(readLocation("not form data" as unknown as FormData)).toBeNull();
});

it("lot-location-at-entry: a post that is not form data still meets the caller check first", async () => {
  const forged = "not form data" as unknown as FormData;
  const write = vi.fn(async () => lot);
  const result = await decideReceiptSave(
    forged,
    saveDeps({ caller: async () => ({ status: "ended" }), write }),
    readLocation(forged),
  );
  expect(result).toEqual({ status: "refused", message: "You're signed out. Sign in again to save this receipt." });
  expect(write).not.toHaveBeenCalled();
});
