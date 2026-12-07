import { readFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, afterEach, beforeEach, expect, it } from "vitest";
import { listStockLots } from "../src/lib/home.js";
import { createTypedClient, type TypedClient } from "../src/lib/supabase.js";
import { PAGE_SIZE } from "../src/lib/trace.js";
import {
  adjustCall,
  assertLedgerInvariants,
  callAsOperator,
  closePool,
  correctCall,
  idOf,
  inOperatorTransaction,
  PROD_502_ID,
  produceCall,
  query,
  RAW_TOM_ID,
  receiveCall,
  resetTestData,
  reverseCall,
  saleCall,
  VENDOR_ID,
  voidReceiptCall,
  voidSaleCall,
  type OpCall,
} from "./db.js";
import { resolveStackEnv } from "./env.js";
import { signInNonOperator, signInOperator } from "./users.js";

// Every name, number, and figure in this file is made up. Setup goes through the operations
// only. Lbs, costs, and values are read back as the view's own text, so a view that rounds fails,
// and no figure goes through JavaScript arithmetic.

type Loose = SupabaseClient;

async function run(call: OpCall): Promise<string> {
  const outcome = await callAsOperator(call);
  if (!outcome.ok) throw new Error(`${call.fn}: ${outcome.error}`);
  return idOf(outcome);
}

// The same call with an explicit lot or batch number, so a test controls number order.
function numbered(call: OpCall, number: string): OpCall {
  const key = call.fn === "receive_lot" ? "p_lot_number" : "p_batch_number";
  return { fn: call.fn, args: { ...call.args, [key]: number } };
}

// The view's rows that differ from the lots and finished goods with lbs left, column by column.
// Lots read current_unit_cost, so a view that reads unit_cost fails after a corrected receipt.
const SOURCE_ROWS = `
  select l.id as stock_id, 'raw' as kind, p.id as product_id, p.code, p.description,
         l.lot_number as number, v.name as vendor, l.received_date as stock_date,
         l.remaining_lbs::text as lbs_left, l.current_unit_cost::text as cost_per_lb
  from public.lots l
  join public.products p on p.id = l.product_id
  join public.vendors v on v.id = l.vendor_id
  where l.remaining_lbs > 0
  union all
  select f.id, 'finished', p.id, p.code, p.description,
         b.batch_number, null, f.produced_date,
         f.lbs_remaining::text, f.cost_per_lb::text
  from public.finished_goods f
  join public.products p on p.id = f.finished_product_id
  join public.production_batches b on b.id = f.batch_id
  where f.lbs_remaining > 0`;

const VIEW_ROWS = `
  select stock_id, kind, product_id, code, description, number, vendor, stock_date,
         lbs_left::text as lbs_left, cost_per_lb::text as cost_per_lb
  from public.v_stock_lots`;

// Each product whose listed lbs differ from its stock on hand, or that lists a row with none on hand.
async function lbsDisagreements() {
  return query(
    `select s.code, s.lbs_on_hand::text as on_hand, coalesce(sum(v.lbs_left), 0)::text as listed,
            count(v.stock_id)::int as rows
     from public.v_stock_on_hand s
     left join public.v_stock_lots v on v.product_id = s.product_id
     group by s.code, s.lbs_on_hand
     having coalesce(sum(v.lbs_left), 0) <> s.lbs_on_hand or (s.lbs_on_hand = 0 and count(v.stock_id) > 0)`,
  );
}

// Whether the listed values add up, per kind, to the stock value view's own totals, exactly.
async function valueAgreement() {
  return query(
    `select (select coalesce(sum(value), 0) from public.v_stock_lots where kind = 'raw') = s.raw_value as raw,
            (select coalesce(sum(value), 0) from public.v_stock_lots where kind = 'finished') = s.finished_value as finished
     from public.v_stock_value s`,
  );
}

async function ranksByCode() {
  return query<{ code: string; ranks: number[] }>(
    `select code, array_agg(draw_rank::int order by draw_rank) as ranks
     from public.v_stock_lots group by code order by code`,
  );
}

beforeEach(async () => {
  await resetTestData();
});
afterEach(async () => {
  await assertLedgerInvariants();
});
afterAll(async () => {
  await closePool();
});

it("AC-0001: the view lists exactly the lots and finished goods with lbs left", async () => {
  const lotA = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 1000, 1.68, "2026-06-01"));
  await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 500, 1.8, "2026-06-02"));
  const voided = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 200, 1.7, "2026-06-03"));
  const adjusted = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.75, "2026-06-04"));
  await run(produceCall(PROD_502_ID, 400, null, "2026-06-05"));
  await run(saleCall(PROD_502_ID, 100, 3.5, "2026-06-06"));
  const reversed = await run(produceCall(PROD_502_ID, 100, null, "2026-06-07"));
  await run(reverseCall(reversed));
  await run(voidReceiptCall(voided));
  await run(adjustCall(adjusted, 0));

  const listed = await query<{ id: string }>(`select stock_id as id from public.v_stock_lots order by 1`);
  const holding = await query<{ id: string }>(
    `select id from public.lots where remaining_lbs > 0
     union all select id from public.finished_goods where lbs_remaining > 0 order by 1`,
  );
  expect(listed).toEqual(holding);
  expect(listed.map((r) => r.id)).toContain(lotA);
  expect(listed).toHaveLength(3);
});

it("AC-0002: each row carries its lot's or finished good's values, with a corrected receipt's new cost", async () => {
  const corrected = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 1000, 1.9, "2026-06-01"));
  await run(correctCall(corrected, 1.8, 1000));
  await run(produceCall(PROD_502_ID, 400, null, "2026-06-02"));

  expect(await query(`${VIEW_ROWS} order by stock_id`)).toEqual(await query(`${SOURCE_ROWS} order by stock_id`));
  expect(await query(`select cost_per_lb::text as cost from public.v_stock_lots where stock_id = $1`, [corrected])).toEqual([
    { cost: "1.8000" },
  ]);
  expect(await query(`select vendor from public.v_stock_lots where kind = 'finished'`)).toEqual([{ vendor: null }]);
});

it("AC-0003: a row's value is its lbs left times its cost per lb, unrounded", async () => {
  await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 1000, 1.68, "2026-06-01"));
  await run(produceCall(PROD_502_ID, 400, null, "2026-06-02"));
  await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 500, 1.8, "2026-06-03"));

  expect(
    await query(
      `select kind, lbs_left::text as lbs, cost_per_lb::text as cost, value::text as value
       from public.v_stock_lots order by kind, stock_date`,
    ),
  ).toEqual([
    { kind: "finished", lbs: "308.000", cost: "2.6318", value: "810.5944000" },
    { kind: "raw", lbs: "600.000", cost: "1.6800", value: "1008.0000000" },
    { kind: "raw", lbs: "500.000", cost: "1.8000", value: "900.0000000" },
  ]);
});

it("AC-0004: once the oldest lot and the oldest finished good are emptied, each product's ranks run from 1", async () => {
  await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.68, "2026-06-01"));
  await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 300, 1.7, "2026-06-02"));
  await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.75, "2026-06-03"));
  // The first batch empties the oldest lot; the second takes 100 lbs of the next.
  await run(produceCall(PROD_502_ID, 100, null, "2026-06-04"));
  await run(produceCall(PROD_502_ID, 100, null, "2026-06-05"));
  // The sale empties the older finished good (77 lbs) while the newer one still holds stock.
  await run(saleCall(PROD_502_ID, 77, 3.5, "2026-06-06"));

  expect(await query(`select count(*)::int as n from public.lots where remaining_lbs = 0`)).toEqual([{ n: 1 }]);
  expect(await query(`select count(*)::int as n from public.finished_goods where lbs_remaining = 0`)).toEqual([{ n: 1 }]);
  expect(await ranksByCode()).toEqual([
    { code: "502", ranks: [1] },
    { code: "RAW-TOM", ranks: [1, 2] },
  ]);
});

// Seeds three rows on a later date and then one row on an older date, numbered in the reverse of
// their entry order, so neither entry order nor number order alone puts the older row first. Ids
// are random, so the seed is retried while the three later rows' id order equals their entry order.
async function seedTiedRows(seed: () => Promise<string[]>): Promise<string[]> {
  for (let attempt = 1; attempt <= 10; attempt++) {
    const entered = await seed();
    const later = entered.slice(0, 3);
    if ([...later].sort().join() !== later.join()) return entered;
    await resetTestData();
  }
  throw new Error("AC-0028: ten seeds in a row gave the later rows ids in entry order");
}

async function ranksOf(ids: string[]): Promise<Map<string, number>> {
  const rows = await query<{ stock_id: string; draw_rank: number }>(
    `select stock_id, draw_rank::int as draw_rank from public.v_stock_lots where stock_id = any($1)`,
    [ids],
  );
  return new Map(rows.map((r) => [r.stock_id, r.draw_rank]));
}

// Lbs taken per rank, from the ranks read before the draw and the lbs the draw took per row.
function takenByRank(ranks: Map<string, number>, taken: { id: string; lbs: string }[]): Record<number, string> {
  return Object.fromEntries(taken.map((t) => [ranks.get(t.id)!, t.lbs]));
}

it("AC-0028: a batch draws raw lots in draw_rank order", async () => {
  const entered = await seedTiedRows(async () => [
    await run(numbered(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.7, "2026-06-10"), "L-TIE-4")),
    await run(numbered(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.71, "2026-06-10"), "L-TIE-3")),
    await run(numbered(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.72, "2026-06-10"), "L-TIE-2")),
    await run(numbered(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.73, "2026-06-01"), "L-TIE-1")),
  ]);
  const ranks = await ranksOf(entered);
  expect([...ranks.values()].sort()).toEqual([1, 2, 3, 4]);

  const batch = await run(produceCall(PROD_502_ID, 250, null, "2026-06-11"));
  const taken = await query<{ id: string; lbs: string }>(
    `select lot_id as id, lbs_consumed::text as lbs from public.production_batch_lots where batch_id = $1`,
    [batch],
  );
  expect(takenByRank(ranks, taken)).toEqual({ 1: "100.000", 2: "100.000", 3: "50.000" });
});

it("AC-0028: a sale draws finished goods in draw_rank order", async () => {
  const entered = await seedTiedRows(async () => {
    await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 1000, 1.68, "2026-06-01"));
    const batches = [
      await run(numbered(produceCall(PROD_502_ID, 100, null, "2026-06-12"), "B-TIE-4")),
      await run(numbered(produceCall(PROD_502_ID, 100, null, "2026-06-12"), "B-TIE-3")),
      await run(numbered(produceCall(PROD_502_ID, 100, null, "2026-06-12"), "B-TIE-2")),
      await run(numbered(produceCall(PROD_502_ID, 100, null, "2026-06-11"), "B-TIE-1")),
    ];
    const goods = await query<{ id: string; batch_id: string }>(
      `select id, batch_id from public.finished_goods where batch_id = any($1)`,
      [batches],
    );
    return batches.map((b) => goods.find((g) => g.batch_id === b)!.id);
  });
  const ranks = await ranksOf(entered);
  expect([...ranks.values()].sort()).toEqual([1, 2, 3, 4]);

  const sale = await run(saleCall(PROD_502_ID, 194, 3.5, "2026-06-13"));
  const taken = await query<{ id: string; lbs: string }>(
    `select finished_goods_id as id, lbs_sold::text as lbs from public.sale_items where sale_id = $1`,
    [sale],
  );
  expect(takenByRank(ranks, taken)).toEqual({ 1: "77.000", 2: "77.000", 3: "40.000" });
});

it("AC-0005 and AC-0006: listed lbs and values agree with stock on hand and stock value after every kind of entry", async () => {
  const steps: [string, () => Promise<unknown>][] = [];
  let lotA = "";
  let lotB = "";
  steps.push(["a receipt", async () => (lotA = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 1000, 1.68, "2026-06-01")))]);
  steps.push(["a second receipt", async () => (lotB = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 500, 1.9, "2026-06-02")))]);
  steps.push(["a batch", () => run(produceCall(PROD_502_ID, 400, null, "2026-06-03"))]);
  steps.push(["a sale", () => run(saleCall(PROD_502_ID, 100, 3.5, "2026-06-04"))]);
  steps.push(["a voided receipt", async () => run(voidReceiptCall(await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 200, 1.7, "2026-06-05"))))]);
  steps.push(["a voided sale", async () => run(voidSaleCall(await run(saleCall(PROD_502_ID, 50, 3.5, "2026-06-06"))))]);
  steps.push(["a corrected receipt", () => run(correctCall(lotB, 1.8, 500))]);
  steps.push(["a reversed batch", async () => run(reverseCall(await run(produceCall(PROD_502_ID, 100, null, "2026-06-07"))))]);
  steps.push(["a lot adjusted down", () => run(adjustCall(lotA, 450))]);

  for (const [name, step] of steps) {
    await step();
    expect(await lbsDisagreements(), `lbs after ${name}`).toEqual([]);
    expect(await valueAgreement(), `value after ${name}`).toEqual([{ raw: true, finished: true }]);
  }
});

it("AC-0007: anon's read of the view is refused", async () => {
  await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 1000, 1.68, "2026-06-01"));
  const env = resolveStackEnv();
  const anon = createTypedClient(env.apiUrl, env.anonKey) as unknown as Loose;
  const refused = await anon.from("v_stock_lots").select("*");
  expect(refused.error?.code).toBe("42501");
});

it("AC-0029: a signed-in non-operator reads no row of the view", async () => {
  await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 1000, 1.68, "2026-06-01"));
  const nonOperator = (await signInNonOperator()) as unknown as Loose;
  const none = await nonOperator.from("v_stock_lots").select("*");
  expect(none.error).toBeNull();
  expect(none.data).toEqual([]);
});

it("AC-0030: an operator and service_role each read a row of the view", async () => {
  await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 1000, 1.68, "2026-06-01"));
  const env = resolveStackEnv();
  const service = createTypedClient(env.apiUrl, env.serviceRoleKey) as unknown as Loose;
  const operator = (await signInOperator()) as unknown as Loose;
  for (const [role, client] of [["operator", operator], ["service_role", service]] as const) {
    const res = await client.from("v_stock_lots").select("*");
    expect(res.error, role).toBeNull();
    expect(res.data?.length, role).toBeGreaterThanOrEqual(1);
  }
});

it("AC-0008: anon and public hold no privilege on the view, and authenticated and service_role hold SELECT only", async () => {
  const rows = await query<{ grantee: string; privilege: string }>(
    `select case when a.grantee = 0 then 'public' else pg_get_userbyid(a.grantee) end as grantee,
            a.privilege_type as privilege
     from pg_class c cross join lateral aclexplode(c.relacl) a
     where c.relnamespace = 'public'::regnamespace and c.relname = 'v_stock_lots'
     order by 1, 2`,
  );
  const held = (who: string) => rows.filter((r) => r.grantee === who).map((r) => r.privilege);
  expect(held("anon")).toEqual([]);
  expect(held("public")).toEqual([]);
  expect(held("authenticated")).toEqual(["SELECT"]);
  expect(held("service_role")).toEqual(["SELECT"]);
});

it("AC-0009: the view runs as the caller", async () => {
  expect(
    await query(`select reloptions from pg_class where relnamespace = 'public'::regnamespace and relname = 'v_stock_lots'`),
  ).toEqual([{ reloptions: ["security_invoker=true"] }]);
});

// ---- The read ----

it("AC-0010: listStockLots returns every row past max_rows, ordered by code, draw_rank, and stock_id", async () => {
  const maxRows = Number(/^max_rows\s*=\s*(\d+)/m.exec(readFileSync("supabase/config.toml", "utf8"))?.[1]);
  expect(maxRows).toBeGreaterThan(0);
  // Explicit lot numbers, since generated ones can collide over this many receipts on one date. They run
  // in reverse of entry order, so a read sorted by lot number instead of draw_rank fails the order check.
  await inOperatorTransaction(async (call) => {
    for (let i = 0; i <= maxRows; i++) {
      const number = `L-MANY-${String(maxRows - i).padStart(5, "0")}`;
      const lot = numbered(receiveCall(RAW_TOM_ID, VENDOR_ID, 1, 1.68, "2026-06-01"), number);
      const outcome = await call(lot);
      if (!outcome.ok) throw new Error(`receive_lot: ${outcome.error}`);
    }
  });
  const lines = await listStockLots(await signInOperator());
  expect(lines).toHaveLength(maxRows + 1);
  const order = await query<{ stock_id: string }>(
    `select stock_id from public.v_stock_lots order by code, draw_rank, stock_id`,
  );
  expect(lines.map((line) => line.stockId)).toEqual(order.map((row) => row.stock_id));
}, 120_000);

it("AC-0011: listStockLots throws a listStockLots failed: error when the database refuses the read", async () => {
  const operator = await signInOperator();
  await expect(listStockLots(operator)).resolves.toEqual([]);
  await query(`revoke select on public.v_stock_lots from authenticated`);
  try {
    await expect(listStockLots(operator)).rejects.toThrow(/^listStockLots failed: /);
  } finally {
    await query(`grant select on public.v_stock_lots to authenticated`);
  }
});

// A stand-in for the client: each view read returns rows keyed on stock_id, and the count it
// reports grows by one on every read, as if a save landed between every two pages.
function changingClient(): { client: TypedClient; calls: () => number } {
  let calls = 0;
  const reads = {
    select: () => reads,
    order: () => reads,
    range: async (from: number, to: number) => {
      const count = 600 + calls++;
      const data = Array.from({ length: Math.max(0, Math.min(to + 1, count) - from) }, (_, k) => ({
        stock_id: `stock-${from + k}`,
      }));
      return { data, error: null, count };
    },
  };
  return { client: { from: () => reads } as unknown as TypedClient, calls: () => calls };
}

it("AC-0012: listStockLots throws when the count changes between pages in each of two full reads", async () => {
  const { client, calls } = changingClient();
  await expect(listStockLots(client)).rejects.toThrow(
    "listStockLots failed: the stock lots changed while they were being read",
  );
  expect(PAGE_SIZE).toBeLessThan(600);
  expect(calls()).toBe(2 * Math.ceil(600 / PAGE_SIZE));
});
