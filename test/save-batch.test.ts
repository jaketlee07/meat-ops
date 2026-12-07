import { expect, it, vi } from "vitest";
import { decideSave, type SaveDeps } from "../src/app/production/save-batch.js";

const validFields = {
  productCode: "502",
  rawLbs: "2000",
  finishedLbs: "",
  productionDate: "2026-10-06",
  notes: "",
  crewSize: "",
  crewHours: "",
  today: "2026-10-08",
};

async function unreachable(): Promise<never> {
  throw new Error("unreachable");
}

// STUB: AC-0034
it("AC-0034: a read before the write fails, so nothing is written", async () => {
  let wrote = false;
  const deps: SaveDeps<null> = {
    caller: async () => ({ status: "operator", client: null }),
    readBefore: async () => {
      throw new Error("listFinishedProducts failed: fetch failed");
    },
    listLocations: unreachable,
    write: async () => {
      wrote = true;
      return unreachable();
    },
    readAfter: unreachable,
  };
  expect(await decideSave(validFields, deps)).toEqual({
    status: "refused",
    message: "The batch wasn't saved. Try again in a moment.",
  });
  expect(wrote).toBe(false);
});

import { RpcError, type ProductionBatch } from "../src/lib/rpc.js";
import { resultView } from "../src/app/production/result-view.js";
import { parseBatchForm } from "../src/lib/batch-input.js";
import type { AfterWrite, ReadyToWrite, SaveState } from "../src/app/production/save-batch.js";

const TRY_AGAIN = "The batch wasn't saved. Try again in a moment.";

const stock = (qtyOnHand: number, movingAvgCost: number) => ({
  balance: { qtyOnHand, movingAvgCost },
  nonVoidReceipts: 1,
});

function ready(finishedLbs?: number): ReadyToWrite {
  return {
    ok: true,
    input: { productCode: "502", rawLbs: 2000, productionDate: "2026-10-06", finishedLbs },
    product: {
      id: "fp",
      code: "502",
      description: "Trim 50/50",
      shrinkPct: 0.23,
      raw: { id: "rp", code: "102", description: "Raw trim", active: true },
    },
    stockBefore: stock(8000, 1.725),
  } as ReadyToWrite;
}

const batch = (finishedLbsOut: number): ProductionBatch => ({
  id: "b1",
  batch_number: "B-0001",
  production_date: "2026-10-06",
  raw_lbs_in: 2000,
  finished_lbs_out: finishedLbsOut,
  raw_cost_total: 3360,
  cost_per_finished_lb: 2.6318,
  shrink_pct_used: 0.23,
  finished_product_id: "fp",
  created_at: "2026-10-08T00:00:00Z",
  notes: null,
  reversed_at: null,
  reversal_reason: null,
  stock_seq: 1,
  crew_size: null,
  crew_hours: null,
  labor_rate_per_hour: null,
  labor_per_finished_lb: null,
});

const after: AfterWrite = {
  lotsUsed: [
    { lotNumber: "L-1", receivedDate: "2026-10-01", vendorName: "Acme", lbsDrawn: 2000, costPerLb: 1.68 },
  ],
  finishedLot: { lbsProduced: 1540, costPerLb: 2.6318 },
  stockAfter: stock(6000, 1.74),
} as AfterWrite;

function spyDeps(caller: SaveDeps<null>["caller"]) {
  const calls: string[] = [];
  const deps: SaveDeps<null> = {
    caller,
    readBefore: async () => {
      calls.push("readBefore");
      return ready();
    },
    listLocations: unreachable,
    write: async () => {
      calls.push("write");
      return batch(1540);
    },
    readAfter: async () => {
      calls.push("readAfter");
      return after;
    },
  };
  return { calls, deps };
}

function saved(state: SaveState) {
  if (state.status !== "saved") throw new Error(`expected saved, got ${state.status}`);
  return state;
}

it("AC-0004: an ended session refuses and calls nothing", async () => {
  const { calls, deps } = spyDeps(async () => ({ status: "ended" }));
  expect(await decideSave(validFields, deps)).toEqual({
    status: "refused",
    message: "You're signed out. Sign in again to save this batch.",
  });
  expect(calls).toEqual([]);
});

it("AC-0067: a non-operator is refused and nothing is called", async () => {
  const { calls, deps } = spyDeps(async () => ({ status: "not-operator" }));
  expect(await decideSave(validFields, deps)).toEqual({
    status: "refused",
    message: "The batch wasn't saved. This account isn't allowed to use Meat Ops.",
  });
  expect(calls).toEqual([]);
});

it("AC-0034: a failed caller check refuses and calls nothing", async () => {
  const { calls, deps } = spyDeps(async () => ({ status: "failed", error: new Error("fetch failed") }));
  expect(await decideSave(validFields, deps)).toEqual({ status: "refused", message: TRY_AGAIN });
  expect(calls).toEqual([]);
});

it("AC-0010: field errors from the rules come back as an invalid state, with no write", async () => {
  const { calls, deps } = spyDeps(async () => ({ status: "operator", client: null }));
  deps.readBefore = async () => ({ ok: false, errors: { rawLbs: "Raw lbs must be above 0." } });
  expect(await decideSave(validFields, deps)).toEqual({
    status: "invalid",
    fieldErrors: { rawLbs: "Raw lbs must be above 0." },
  });
  expect(calls).toEqual([]);
});

it("AC-0035: a write that throws with no code says the batch may not have been saved", async () => {
  const { deps } = spyDeps(async () => ({ status: "operator", client: null }));
  deps.write = async () => {
    throw new Error("produceBatch failed: fetch failed");
  };
  expect(await decideSave(validFields, deps)).toEqual({
    status: "refused",
    message:
      "The batch may not have been saved. Reload this page and check Recent batches before saving again.",
  });
});

it("AC-0035: a write that resolves with no batch row says the batch may not have been saved", async () => {
  const { deps } = spyDeps(async () => ({ status: "operator", client: null }));
  deps.write = async () => null as unknown as ProductionBatch;
  expect(await decideSave(validFields, deps)).toEqual({
    status: "refused",
    message:
      "The batch may not have been saved. Reload this page and check Recent batches before saving again.",
  });
});

it("AC-0075: an engine refusal outside AC-0030 to AC-0033 is shown after the lead", async () => {
  const { deps } = spyDeps(async () => ({ status: "operator", client: null }));
  deps.write = async () => {
    throw new RpcError("produceBatch failed: produce_batch: something else is wrong", "P0001");
  };
  const state = await decideSave(validFields, deps);
  expect(state).toEqual({ status: "refused", message: "The batch wasn't saved. something else is wrong" });
});

it("AC-0080: a not-allowed refusal from the write gets the not-allowed text", async () => {
  const { deps } = spyDeps(async () => ({ status: "operator", client: null }));
  deps.write = async () => {
    throw new RpcError("produceBatch failed: permission denied", "42501");
  };
  expect(await decideSave(validFields, deps)).toEqual({
    status: "refused",
    message: "The batch wasn't saved. This account isn't allowed to use Meat Ops.",
  });
});

it("AC-0029, AC-0073: a read after the write fails, so the batch is saved with no totals", async () => {
  const { deps } = spyDeps(async () => ({ status: "operator", client: null }));
  deps.readAfter = async () => {
    throw new Error("listLotsUsed failed: permission denied");
  };
  const state = saved(await decideSave(validFields, deps));
  expect(state.totals).toBeNull();
  expect(state.batch.batchNumber).toBe("B-0001");
  const view = resultView(state);
  expect(view.lines).toContainEqual({ label: "Batch number", value: "B-0001" });
  expect(view.lines).toContainEqual({ label: "Product shrink", value: "23%" });
  expect(view.sections).toBeNull();
  expect(view.notice).toBe(
    "The batch was saved, but its lots and stock couldn't be loaded. Reload this page to see them.",
  );
});

it("AC-0018, AC-0019, AC-0025, AC-0026: every read succeeds, so the totals are carried and shown", async () => {
  const { calls, deps } = spyDeps(async () => ({ status: "operator", client: null }));
  const state = saved(await decideSave(validFields, deps));
  expect(calls).toEqual(["readBefore", "write", "readAfter"]);
  expect(state.totals?.stock.before).toEqual({ qtyOnHand: 8000, averageCost: 1.725 });
  const view = resultView(state);
  expect(view.notice).toBeNull();
  expect(view.lines).toContainEqual({ label: "Finished lbs out", value: "1,540 lbs (from shrink)" });
  expect(view.lines).toContainEqual({ label: "Product shrink", value: "23%" });
  expect(view.sections?.lotsUsed).toEqual([
    { lotNumber: "L-1", receivedDate: "Oct 1, 2026", vendorName: "Acme", lbsDrawn: "2,000 lbs", costPerLb: "$1.6800/lb" },
  ]);
  expect(view.sections?.finishedStock).toEqual({ lbs: "1,540 lbs", costPerLb: "$2.6318/lb" });
  expect(view.sections?.stock).toEqual({
    onHandBefore: "8,000 lbs",
    onHandAfter: "6,000 lbs",
    averageBefore: "$1.7250/lb",
    averageAfter: "$1.7400/lb",
  });
});

it("AC-0072: the not-used note shows only when finished lbs was filled", async () => {
  const { deps } = spyDeps(async () => ({ status: "operator", client: null }));
  deps.readBefore = async () => ready(1500);
  deps.write = async () => batch(1500);
  const view = resultView(saved(await decideSave(validFields, deps)));
  expect(view.lines).toContainEqual({
    label: "Product shrink",
    value: "23% (not used, finished lbs measured)",
  });
  expect(view.lines).toContainEqual({ label: "Finished lbs out", value: "1,500 lbs (measured)" });
});

// ---- Crew (docs/specs/labor-cost-per-batch) ----

it("labor-cost-per-batch: the crew typed in the fields reaches the write through parseBatchForm, and the returned crew columns reach the saved batch and its panel lines", async () => {
  const { deps } = spyDeps(async () => ({ status: "operator", client: null }));
  // As saveBatch's own readBefore does, the fields go through parseBatchForm, so the crew the write gets is the typed one.
  deps.readBefore = async (_client, fields) => {
    const parsed = parseBatchForm(fields, new Set(["502"]));
    if (!parsed.ok) throw new Error(`the fixture's fields were refused: ${JSON.stringify(parsed.errors)}`);
    return { ...ready(), input: parsed.value };
  };
  const written: ReadyToWrite[] = [];
  deps.write = async (_client, before) => {
    written.push(before);
    return { ...batch(1540), crew_size: 4, crew_hours: 7.7, labor_rate_per_hour: 20, labor_per_finished_lb: 0.4 };
  };
  const state = saved(await decideSave({ ...validFields, crewSize: "4", crewHours: "7.7" }, deps));
  expect(written.map((before) => before.input.crew)).toEqual([{ size: 4, hours: 7.7 }]);
  expect(state.batch).toMatchObject({ crewSize: 4, crewHours: 7.7, laborRatePerHour: 20, laborPerFinishedLb: 0.4 });
  expect(resultView(state).lines.slice(6, 10)).toEqual([
    { label: "Raw cost", value: "$3,360.00" },
    { label: "Crew", value: "4 people for 7.7 hours" },
    { label: "Crew labor", value: "$0.4000/lb at $20.00/hr" },
    { label: "Cost per finished lb", value: "$2.6318/lb" },
  ]);
});

// ---- lot-location-at-entry: the posted location ----

const COOLER_A = { id: "c0a1b2c3-0000-4000-8000-00000000000a", name: "Cooler A" };

function locationDeps(listLocations: SaveDeps<null>["listLocations"]) {
  const { calls, deps } = spyDeps(async () => ({ status: "operator", client: null }));
  const writes: Array<string | null> = [];
  deps.listLocations = async (client) => {
    calls.push("listLocations");
    return listLocations(client);
  };
  deps.write = async (_client, _before, locationId) => {
    calls.push("write");
    writes.push(locationId);
    return batch(1540);
  };
  return { calls, writes, deps };
}

it("lot-location-at-entry AC-0021: a location value the list does not hold, an id or not, is refused with no write call", async () => {
  for (const value of ["9f1c2a9e-0b7d-4c2e-9a51-3d8e7f40b2c6", "not an id"]) {
    const { calls, deps } = locationDeps(async () => [COOLER_A]);
    expect(await decideSave(validFields, deps, value)).toEqual({
      status: "refused",
      message: "The batch wasn't saved. That location doesn't exist. Reload to see the latest locations.",
    });
    expect(calls).toEqual(["readBefore", "listLocations"]);
  }
});

it("lot-location-at-entry AC-0017: a held location reaches the write with its id, and the batch result lists it after Cost per finished lb", async () => {
  const { calls, writes, deps } = locationDeps(async () => [COOLER_A]);
  const state = saved(await decideSave(validFields, deps, COOLER_A.id));
  expect(calls).toEqual(["readBefore", "listLocations", "write", "readAfter"]);
  expect(writes).toEqual([COOLER_A.id]);
  expect(state.location).toBe("Cooler A");
  const view = resultView(state);
  expect(view.lines.at(-1)).toEqual({ label: "Location", value: "Cooler A" });
  expect(view.lines.at(-2)?.label).toBe("Cost per finished lb");
});

it("lot-location-at-entry: a blank location reads no list, reaches the write with none, and saves with no location", async () => {
  const { calls, writes, deps } = locationDeps(unreachable);
  const state = saved(await decideSave(validFields, deps, null));
  expect(calls).toEqual(["readBefore", "write", "readAfter"]);
  expect(writes).toEqual([null]);
  expect(state).not.toHaveProperty("location");
  expect(resultView(state).lines.map((line) => line.label)).not.toContain("Location");
});

it("lot-location-at-entry: a location list read that fails is a before-write failure, with no write call", async () => {
  const { calls, deps } = locationDeps(async () => {
    throw new Error("listLocations failed: fetch failed");
  });
  const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    expect(await decideSave(validFields, deps, COOLER_A.id)).toEqual({ status: "refused", message: TRY_AGAIN });
    expect(spy).toHaveBeenCalledWith("saveBatch failed at before-write: listLocations failed: fetch failed");
  } finally {
    spy.mockRestore();
  }
  expect(calls).toEqual(["readBefore", "listLocations"]);
});
