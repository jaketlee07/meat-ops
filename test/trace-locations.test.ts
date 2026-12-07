import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";
import { answerFor } from "../src/lib/ask-answers.js";
import type { TypedClient } from "../src/lib/supabase.js";
import { getLotLocations, getLotTrace, type LotTrace } from "../src/lib/trace.js";
import {
  assertLedgerInvariants,
  callAsOperator,
  closePool,
  idOf,
  insertLocation,
  moveCall,
  type OpCall,
  query,
  RAW_TOM_ID,
  receiveCall,
  resetTestData,
  saleFixture,
  VENDOR_ID,
} from "./db.js";
import { signInOperator } from "./users.js";

// The location read for one lot trace (docs/specs/trace-lot-location), against
// the local stack. Locations are loaded through pg and lots placed only through
// move_lot, as test/lot-moves.test.ts does.

let operator: TypedClient;

const GRANTED = ["locations", "v_lot_locations"] as const;

// Grants only where the read is missing: a GRANT makes PostgREST reload its schema cache.
async function restoreGrants(): Promise<void> {
  for (const relation of GRANTED) {
    const [row] = await query<{ granted: boolean }>(
      `select has_table_privilege('authenticated', 'public.${relation}', 'select') as granted`,
    );
    if (!row?.granted) await query(`grant select on public.${relation} to authenticated`);
  }
}

async function move(call: OpCall): Promise<void> {
  const outcome = await callAsOperator(call);
  if (!outcome.ok) throw new Error(`move_lot: ${outcome.error}`);
}

async function finishedIdOf(batchId: string): Promise<string> {
  const [row] = await query<{ id: string }>("select id from finished_goods where batch_id = $1", [batchId]);
  return String(row!.id);
}

async function lotBTrace(lotBNumber: string): Promise<LotTrace> {
  const trace = await getLotTrace(operator, lotBNumber);
  if (!trace) throw new Error(`no trace for ${lotBNumber}`);
  return trace;
}

// The view's location name for one lot, read with SQL, or null when it has no row.
async function viewLocation(kind: "raw" | "finished", stockId: string): Promise<string | null> {
  const rows = await query<{ location: string }>(
    "select location from v_lot_locations where kind = $1 and stock_id = $2",
    [kind, stockId],
  );
  return rows[0]?.location ?? null;
}

beforeAll(async () => {
  operator = await signInOperator();
});
beforeEach(async () => {
  await resetTestData();
});
afterEach(async () => {
  await restoreGrants();
  await assertLedgerInvariants();
});
afterAll(async () => {
  await closePool();
});

it("the lot trace gives lot B's lots id and each finished lot's finished_goods id", async () => {
  const fx = await saleFixture();
  const trace = await lotBTrace(fx.lotBNumber);
  expect(trace.lot.id).toBe(fx.lotBId);
  const finished = await Promise.all([fx.batch1Id, fx.batch2Id].map(finishedIdOf));
  expect(trace.finishedStock.map((stock) => stock.id)).toEqual(finished);
});

it("with no row in locations, the read says no location is loaded", async () => {
  const fx = await saleFixture();
  const locations = await getLotLocations(operator, await lotBTrace(fx.lotBNumber));
  expect(locations.loaded).toBe(false);
  expect(locations.lot).toBeNull();
  expect([...locations.finished]).toEqual([]);
});

it("the read gives each listed lot's latest location, as v_lot_locations does, or none", async () => {
  const fx = await saleFixture();
  const coolerA = await insertLocation("Cooler A");
  const freezer = await insertLocation("Freezer");
  const [batch1Finished, batch2Finished] = await Promise.all([fx.batch1Id, fx.batch2Id].map(finishedIdOf));

  // Loaded, and nothing moved yet: lot B and both finished lots have none.
  const unmoved = await getLotLocations(operator, await lotBTrace(fx.lotBNumber));
  expect(unmoved).toEqual({ loaded: true, lot: null, finished: new Map() });

  await move(moveCall("raw", fx.lotBId, coolerA));
  await move(moveCall("raw", fx.lotBId, freezer));
  await move(moveCall("finished", batch1Finished!, coolerA));
  const trace = await lotBTrace(fx.lotBNumber);
  const locations = await getLotLocations(operator, trace);
  expect(locations.loaded).toBe(true);
  expect(locations.lot).toBe("Freezer");
  expect(locations.lot).toBe(await viewLocation("raw", fx.lotBId));
  expect(locations.finished.get(batch1Finished!)).toBe("Cooler A");
  expect(locations.finished.get(batch1Finished!)).toBe(await viewLocation("finished", batch1Finished!));
  expect(locations.finished.has(batch2Finished!)).toBe(false);
  expect(await viewLocation("finished", batch2Finished!)).toBeNull();
  // Only the lots this trace lists: another lot, moved too, is not in it.
  const other = await callAsOperator(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.9, "2026-10-09"));
  await move(moveCall("raw", idOf(other), coolerA));
  expect(await getLotLocations(operator, trace)).toEqual(locations);
});

for (const relation of ["v_lot_locations", "locations"] as const) {
  it(`the read throws "getLotLocations failed:" when select on ${relation} is revoked from authenticated`, async () => {
    const fx = await saleFixture();
    const coolerA = await insertLocation("Cooler A");
    await move(moveCall("raw", fx.lotBId, coolerA));
    const trace = await lotBTrace(fx.lotBNumber);
    await expect(getLotLocations(operator, trace)).resolves.toMatchObject({ loaded: true, lot: "Cooler A" });
    await query(`revoke select on public.${relation} from authenticated`);
    try {
      await expect(getLotLocations(operator, trace)).rejects.toThrow(/^getLotLocations failed: /);
    } finally {
      await query(`grant select on public.${relation} to authenticated`);
    }
  });
}

it("AC-0014: Ask's answer for the sales from lot B is the same text with the location reads refused", async () => {
  const fx = await saleFixture({ listPrice: true, sale: true });
  const coolerA = await insertLocation("Cooler A");
  await move(moveCall("raw", fx.lotBId, coolerA));
  const ask = () => answerFor(operator, { query: "lot_sales", number: fx.lotBNumber });
  const granted = await ask();
  expect(granted?.text.items).toEqual(["S-5000 on Oct 8, 2026 (Fulton Market Deli)"]);
  for (const relation of GRANTED) await query(`revoke select on public.${relation} from authenticated`);
  try {
    expect((await ask())?.text).toEqual(granted?.text);
  } finally {
    await restoreGrants();
  }
});
