import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { TypedClient } from "../src/lib/supabase.js";
import { produceBatch, receiveLot, recordSale } from "../src/lib/rpc.js";
import { getPricing, getTrace } from "../src/lib/views.js";
import { signInOperator } from "./users.js";
import {
  CUSTOMER_ID,
  PROD_502_ID,
  RAW_TOM_ID,
  VENDOR_ID,
  assertLedgerInvariants,
  callAsOperator,
  closePool,
  correctCall,
  crewCall,
  getFinishedGoods,
  getInventoryBalance,
  getLots,
  idOf,
  query,
  receiveCall,
  resetTestData,
  saleCall,
  setLaborRateCall,
  sumRemainingLots,
  type Arg,
  type OpCall,
} from "./db.js";

// The seven golden invariants from docs/costing.md. Each test builds its exact
// scenario through the RPC wrappers, then asserts. No cost math in TypeScript:
// the wrappers call the Postgres functions and the assertions read views or raw
// tables. Prices are asserted on rounded display values (toFixed) per the doc;
// values exact by construction (1.725, 1540, 3360) are asserted with equality.

// The suite signs in as the operator with the anon key, the same path as the app.
let client: TypedClient;

beforeAll(async () => {
  client = await signInOperator();
});

beforeEach(async () => {
  await resetTestData();
});

afterEach(async () => {
  await assertLedgerInvariants();
});

afterAll(async () => {
  await closePool();
});

// Conservation holds after any mutating scenario, so it is checked at the end of
// every mutating test in addition to its own dedicated case (invariant 6).
async function assertConservation(): Promise<void> {
  const balance = await getInventoryBalance(RAW_TOM_ID);
  const lotSum = await sumRemainingLots(RAW_TOM_ID);
  if (balance !== null) {
    expect(balance.qty_on_hand).toBeCloseTo(lotSum, 3);
  }
  for (const fg of await getFinishedGoods(PROD_502_ID)) {
    expect(fg.lbs_remaining).toBeLessThanOrEqual(fg.lbs_produced);
  }
}

describe("Costing golden invariants", () => {
  it("1. Moving average: 5000@1.68 then 3000@1.80 => exactly 1.725", async () => {
    await receiveLot(client, {
      productId: RAW_TOM_ID,
      vendorId: VENDOR_ID,
      weightLbs: 5000,
      unitCost: 1.68,
      received: "2026-05-12",
    });
    await receiveLot(client, {
      productId: RAW_TOM_ID,
      vendorId: VENDOR_ID,
      weightLbs: 3000,
      unitCost: 1.8,
      received: "2026-05-19",
    });

    const balance = await getInventoryBalance(RAW_TOM_ID);
    expect(balance).not.toBeNull();
    expect(balance!.qty_on_hand).toBe(8000);
    expect(balance!.moving_avg_cost).toBe(1.725);
    await assertConservation();
  });

  it("2. Pricing tie-out: single lot at 1.68 + fees => final price displays 2.68", async () => {
    await receiveLot(client, {
      productId: RAW_TOM_ID,
      vendorId: VENDOR_ID,
      weightLbs: 5000,
      unitCost: 1.68,
      received: "2026-05-12",
    });

    const pricing = await getPricing(client, "502");
    expect(pricing).toHaveLength(1);
    const row = pricing[0]!;
    expect(Number(row.raw_cost_per_lb)).toBe(1.68);
    expect(Number(row.post_shrink_cost_per_lb).toFixed(4)).toBe("2.1818");
    expect(Number(row.cost_per_lb).toFixed(2)).toBe("2.63");
    expect(Number(row.final_price_per_lb).toFixed(2)).toBe("2.68");
  });

  it("3. Shrinkage yield: 2000 lbs raw at 23% => 1540 lbs finished", async () => {
    await receiveLot(client, {
      productId: RAW_TOM_ID,
      vendorId: VENDOR_ID,
      weightLbs: 5000,
      unitCost: 1.68,
      received: "2026-05-12",
    });

    const batch = await produceBatch(client, {
      finishedProductId: PROD_502_ID,
      rawLbsIn: 2000,
      productionDate: "2026-05-20",
    });

    expect(Number(batch.finished_lbs_out)).toBe(1540);
    await assertConservation();
  });

  it("4. Lot cost is immutable: a price rise creates a new lot, never overwrites", async () => {
    const first = await receiveLot(client, {
      productId: RAW_TOM_ID,
      vendorId: VENDOR_ID,
      weightLbs: 5000,
      unitCost: 1.68,
      received: "2026-05-12",
    });
    await receiveLot(client, {
      productId: RAW_TOM_ID,
      vendorId: VENDOR_ID,
      weightLbs: 3000,
      unitCost: 1.8,
      received: "2026-05-19",
    });

    const lots = await getLots(RAW_TOM_ID);
    expect(lots).toHaveLength(2);

    // The original lot still carries its original cost; the rise added a new lot.
    const original = lots.find((l) => l.id === first.id);
    expect(original).toBeDefined();
    expect(original!.unit_cost).toBe(1.68);
    expect(lots.map((l) => l.unit_cost).sort()).toEqual([1.68, 1.8]);
    await assertConservation();
  });

  it("5. FIFO / specific identification: 2000 lb batch draws entirely from the 1.68 lot", async () => {
    await receiveLot(client, {
      productId: RAW_TOM_ID,
      vendorId: VENDOR_ID,
      weightLbs: 5000,
      unitCost: 1.68,
      received: "2026-05-12",
    });
    await receiveLot(client, {
      productId: RAW_TOM_ID,
      vendorId: VENDOR_ID,
      weightLbs: 3000,
      unitCost: 1.8,
      received: "2026-05-19",
    });

    const batch = await produceBatch(client, {
      finishedProductId: PROD_502_ID,
      rawLbsIn: 2000,
      productionDate: "2026-05-20",
    });

    // 2000 * 1.68 = 3360, all from the oldest lot; not the 1.725 moving average.
    expect(Number(batch.raw_cost_total)).toBe(3360);
    expect(Number(batch.cost_per_finished_lb).toFixed(4)).toBe("2.6318");

    // The 1.68 lot gave up 2000 lbs; the 1.80 lot is untouched.
    const lots = await getLots(RAW_TOM_ID);
    const oldLot = lots.find((l) => l.unit_cost === 1.68)!;
    const newLot = lots.find((l) => l.unit_cost === 1.8)!;
    expect(oldLot.remaining_lbs).toBe(3000);
    expect(newLot.remaining_lbs).toBe(3000);
    await assertConservation();
  });

  it("6. Conservation: qty_on_hand equals sum of remaining lot lbs after production", async () => {
    await receiveLot(client, {
      productId: RAW_TOM_ID,
      vendorId: VENDOR_ID,
      weightLbs: 5000,
      unitCost: 1.68,
      received: "2026-05-12",
    });
    await receiveLot(client, {
      productId: RAW_TOM_ID,
      vendorId: VENDOR_ID,
      weightLbs: 3000,
      unitCost: 1.8,
      received: "2026-05-19",
    });
    await produceBatch(client, {
      finishedProductId: PROD_502_ID,
      rawLbsIn: 2000,
      productionDate: "2026-05-20",
    });

    const balance = await getInventoryBalance(RAW_TOM_ID);
    const lotSum = await sumRemainingLots(RAW_TOM_ID);
    expect(balance).not.toBeNull();
    // 8000 received - 2000 consumed = 6000, and lots must agree exactly.
    expect(balance!.qty_on_hand).toBe(6000);
    expect(lotSum).toBe(6000);
    expect(balance!.qty_on_hand).toBe(lotSum);
    await assertConservation();
  });

  it("7. Traceability: every sale_item resolves to a raw lot with vendor and received_date", async () => {
    await receiveLot(client, {
      productId: RAW_TOM_ID,
      vendorId: VENDOR_ID,
      weightLbs: 5000,
      unitCost: 1.68,
      received: "2026-05-12",
    });
    await produceBatch(client, {
      finishedProductId: PROD_502_ID,
      rawLbsIn: 2000,
      productionDate: "2026-05-20",
    });
    const sale = await recordSale(client, {
      finishedProductId: PROD_502_ID,
      lbs: 500,
      pricePerLb: 2.68,
      customerId: CUSTOMER_ID,
      saleDate: "2026-05-21",
    });

    const trace = await getTrace(client, sale.sale_number);
    expect(trace.length).toBeGreaterThan(0);

    for (const row of trace) {
      expect(row.raw_lot).toBeTruthy();
      expect(row.vendor).toBeTruthy();
      expect(row.received_date).toBeTruthy();
    }

    // Reverse: the sold sale is reachable from the lot it touched.
    expect(trace.some((r) => r.sale_number === sale.sale_number)).toBe(true);
    expect(trace.some((r) => r.raw_lot !== null && r.vendor === "Reyes Meats")).toBe(true);
    await assertConservation();
  });
});

// ---- Crew labor (docs/specs/labor-cost-per-batch) ----
//
// The reference batch: 2,000 raw lbs of 502 from one 5,000-lb RAW-TOM lot, which
// makes 1,540 finished lbs. Every rate and crew is made up. The operations run
// through pg as the operator; the `labor` fee is master data written through pg.
// Figures are read back as text, so none goes through JavaScript arithmetic.

async function run(call: OpCall): Promise<string> {
  const outcome = await callAsOperator(call);
  expect(outcome.ok, `${call.fn}: ${outcome.error}`).toBe(true);
  return idOf(outcome);
}

const receiveTom = (cost: number) => run(receiveCall(RAW_TOM_ID, VENDOR_ID, 5000, cost));
const referenceBatch = (size?: Arg, hours?: Arg) => run(crewCall(PROD_502_ID, 2000, size, hours));
const sell300 = () => run(saleCall(PROD_502_ID, 300, 5));

async function giveLaborFee(amount: string): Promise<void> {
  await query(
    `insert into product_fees(product_id, fee_type_id, amount_per_lb)
     select $1, id, $2::numeric from fee_types where code = 'labor'`,
    [PROD_502_ID, amount],
  );
}

interface BatchFigures {
  crew_size: number | null;
  crew_hours: string | null;
  labor_rate: string | null;
  labor_per_lb: string | null;
  cost: string;
  finished_cost: string;
}

async function figures(batchId: string): Promise<BatchFigures> {
  const [row] = await query<BatchFigures>(
    `select b.crew_size, b.crew_hours::text, b.labor_rate_per_hour::text as labor_rate,
            b.labor_per_finished_lb::text as labor_per_lb, b.cost_per_finished_lb::text as cost,
            fg.cost_per_lb::text as finished_cost
     from production_batches b join finished_goods fg on fg.batch_id = b.id
     where b.id = $1`,
    [batchId],
  );
  return row!;
}

async function saleLineCosts(saleId: string): Promise<string[]> {
  const rows = await query<{ cost: string }>(
    "select cost_per_lb::text as cost from sale_items where sale_id = $1 order by id",
    [saleId],
  );
  return rows.map((r) => r.cost);
}

const NO_CREW = { crew_size: null, crew_hours: null, labor_rate: null, labor_per_lb: null };

describe("Crew labor", () => {
  it("AC-0001: a batch saved with no crew stores no crew and costs 2.6318, with no rate set and with a rate of 20.00", async () => {
    await receiveTom(1.68);
    const before = await referenceBatch();
    expect(await figures(before)).toEqual({ ...NO_CREW, cost: "2.6318", finished_cost: "2.6318" });
    await run(setLaborRateCall(20));
    const after = await referenceBatch();
    expect(await figures(after)).toEqual({ ...NO_CREW, cost: "2.6318", finished_cost: "2.6318" });
  });

  it("AC-0002: with a rate of 20.00, a crew of 4 for 7.7 hours stores its crew, the rate, and 0.4000, and costs 3.0318", async () => {
    await receiveTom(1.68);
    await run(setLaborRateCall(20));
    const batch = await referenceBatch(4, 7.7);
    expect(await figures(batch)).toEqual({
      crew_size: 4,
      crew_hours: "7.70",
      labor_rate: "20.00",
      labor_per_lb: "0.4000",
      cost: "3.0318",
      finished_cost: "3.0318",
    });
  });

  it("AC-0003: crew labor replaces a 0.10 labor fee for that batch only: 3.0318 with a crew, 2.7318 without", async () => {
    await giveLaborFee("0.10");
    await receiveTom(1.68);
    await run(setLaborRateCall(20));
    const crewed = await referenceBatch(4, 7.7);
    expect((await figures(crewed)).cost).toBe("3.0318");
    const uncrewed = await referenceBatch();
    expect((await figures(uncrewed)).cost).toBe("2.7318");
  });

  it("AC-0004: crew labor is rounded on its own and added after: a lot at 1.80 with a crew of 3 for 6.5 hours at 18.50 costs 3.0220, not 3.0219", async () => {
    await receiveTom(1.8);
    await run(setLaborRateCall(18.5));
    const batch = await referenceBatch(3, 6.5);
    expect(await figures(batch)).toEqual({
      crew_size: 3,
      crew_hours: "6.50",
      labor_rate: "18.50",
      labor_per_lb: "0.2343",
      cost: "3.0220",
      finished_cost: "3.0220",
    });
  });

  it("AC-0005: with no rate set, a crew is kept and the batch costs 2.7318 with its 0.10 labor fee", async () => {
    await giveLaborFee("0.10");
    await receiveTom(1.68);
    const batch = await referenceBatch(4, 7.7);
    expect(await figures(batch)).toEqual({
      crew_size: 4,
      crew_hours: "7.70",
      labor_rate: null,
      labor_per_lb: null,
      cost: "2.7318",
      finished_cost: "2.7318",
    });
  });

  it("AC-0006: a batch keeps its rate when the rate changes to 25.00, and the next crew batch takes 25.00 and 0.5000", async () => {
    await receiveTom(1.68);
    await run(setLaborRateCall(20));
    const first = await referenceBatch(4, 7.7);
    const sale = await sell300();
    const kept = await figures(first);
    expect(kept.cost).toBe("3.0318");
    expect(await saleLineCosts(sale)).toEqual(["3.0318"]);
    await run(setLaborRateCall(25));
    expect(await figures(first)).toEqual(kept);
    expect(await saleLineCosts(sale)).toEqual(["3.0318"]);
    const second = await referenceBatch(4, 7.7);
    const next = await figures(second);
    expect(next.labor_rate).toBe("25.00");
    expect(next.labor_per_lb).toBe("0.5000");
  });

  it("AC-0037: setting the first rate re-costs no batch: a crew batch saved with no rate stays at 2.7318 with no rate", async () => {
    await giveLaborFee("0.10");
    await receiveTom(1.68);
    const batch = await referenceBatch(4, 7.7);
    const sale = await sell300();
    await run(setLaborRateCall(20));
    expect(await figures(batch)).toEqual({
      crew_size: 4,
      crew_hours: "7.70",
      labor_rate: null,
      labor_per_lb: null,
      cost: "2.7318",
      finished_cost: "2.7318",
    });
    expect(await saleLineCosts(sale)).toEqual(["2.7318"]);
  });

  it("AC-0007: correcting the lot from 1.68 to 1.80 restates a 2.8661 crew batch, its finished lot, and its sale line to 3.0220, keeping 18.50 and 0.2343", async () => {
    const lot = await receiveTom(1.68);
    await run(setLaborRateCall(18.5));
    const batch = await referenceBatch(3, 6.5);
    expect((await figures(batch)).cost).toBe("2.8661");
    const sale = await sell300();
    await run(correctCall(lot, 1.8, 5000));
    expect(await figures(batch)).toEqual({
      crew_size: 3,
      crew_hours: "6.50",
      labor_rate: "18.50",
      labor_per_lb: "0.2343",
      cost: "3.0220",
      finished_cost: "3.0220",
    });
    expect(await saleLineCosts(sale)).toEqual(["3.0220"]);
  });

  it("AC-0009: crew labor changes no suggested price: the pricing row and the what-if rows match a run with no crew and no rate", async () => {
    async function pricingAfter(withCrew: boolean): Promise<unknown> {
      await resetTestData();
      await giveLaborFee("0.10");
      await receiveTom(1.68);
      if (withCrew) {
        await run(setLaborRateCall(20));
        await referenceBatch(4, 7.7);
      } else {
        await referenceBatch();
      }
      const pricing = await query("select to_jsonb(v) as row from v_product_pricing v where product_id = $1", [
        PROD_502_ID,
      ]);
      const whatIf = await callAsOperator({
        fn: "price_what_if",
        args: { p_raw_product_id: RAW_TOM_ID, p_raw_cost_per_lb: 2 },
      });
      expect(whatIf.ok, whatIf.error).toBe(true);
      return { pricing, whatIf: whatIf.rows };
    }
    const withCrew = await pricingAfter(true);
    const withoutCrew = await pricingAfter(false);
    expect(withCrew).toEqual(withoutCrew);
  });
});
