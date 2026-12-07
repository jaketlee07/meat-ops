import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeEach, expect, it } from "vitest";
import { getRawCostReport } from "../src/lib/reports.js";
import {
  assertLedgerInvariants,
  callAsNonOperator,
  callAsOperator,
  closePool,
  correctCall,
  idOf,
  inOperatorTransaction,
  query,
  RAW_TOM_ID,
  receiveCall,
  resetTestData,
  VENDOR_ID,
  voidReceiptCall,
  type Arg,
  type OpCall,
} from "./db.js";
import { signInNonOperator, signInOperator } from "./users.js";

// Every name, number, and figure in this file is made up. Receipts go through the operations;
// products and vendors are master data and go in with SQL. Lbs and costs are read back as the
// function's own text, so a function that rounds a figure it should not, or skips a rounding,
// fails, and no figure goes through JavaScript arithmetic.

const FROM = "2026-12-01";
const TO = "2026-12-06";

beforeEach(async () => {
  await resetTestData();
});
afterEach(async () => {
  await assertLedgerInvariants();
});
afterAll(async () => {
  await closePool();
});

const reportCall = (from: Arg, to: Arg): OpCall => ({
  fn: "raw_cost_report",
  args: { p_from: from, p_to: to },
});

async function run(call: OpCall): Promise<string> {
  const outcome = await callAsOperator(call);
  if (!outcome.ok) throw new Error(`${call.fn}: ${outcome.error}`);
  return idOf(outcome);
}

const receive = (product: string, vendor: string, lbs: number, cost: number, date: string): Promise<string> =>
  run(receiveCall(product, vendor, lbs, cost, date));

// The same receipt with an explicit lot number, so a test controls lot number order.
const numbered = (call: OpCall, lotNumber: string): OpCall => ({
  fn: call.fn,
  args: { ...call.args, p_lot_number: lotNumber },
});

async function addRaw(code: string): Promise<string> {
  const [row] = await query<{ id: string }>(
    `insert into public.products(code, description, kind) values ($1, $2, 'raw') returning id`,
    [code, `Test raw ${code}`],
  );
  return row!.id;
}

async function addVendor(name: string): Promise<string> {
  const [row] = await query<{ id: string }>(`insert into public.vendors(name) values ($1) returning id`, [name]);
  return row!.id;
}

// receive_lot refuses an inactive product, so a product goes inactive after its receipts.
async function deactivate(productId: string): Promise<void> {
  await query(`update public.products set active = false where id = $1`, [productId]);
}

// pg reads a date column as a Date at local midnight; the tests compare YYYY-MM-DD text.
function dayText(value: unknown): unknown {
  if (!(value instanceof Date)) return value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

type Row = Record<string, unknown>;

async function report(from: string, to: string): Promise<Row[]> {
  const outcome = await callAsOperator(reportCall(from, to));
  if (!outcome.ok) throw new Error(`raw_cost_report: ${outcome.error}`);
  return (outcome.rows ?? []).map((row) =>
    Object.fromEntries(Object.entries(row).map(([key, value]) => [key, dayText(value)])),
  );
}

async function rowFor(productId: string, from = FROM, to = TO): Promise<Row> {
  const rows = (await report(from, to)).filter((r) => r.product_id === productId);
  expect(rows, `one row for ${productId}`).toHaveLength(1);
  return rows[0]!;
}

// The period receipts read straight from lots, for a product.
async function periodLots(productId: string, from = FROM, to = TO): Promise<{ n: number; lbs: string }> {
  const [row] = await query<{ n: number; lbs: string }>(
    `select count(*)::int as n, coalesce(sum(current_weight_lbs), 0)::text as lbs
     from public.lots
     where product_id = $1 and voided_at is null and received_date between $2 and $3`,
    [productId, from, to],
  );
  return row!;
}

it("AC-0001: rows for each active raw product and each inactive raw product with a period receipt, and no other", async () => {
  // RAW-TOM is active with no receipt; 502 is a finished product.
  const inactiveInPeriod = await addRaw("RAW-INA");
  const inactiveOutside = await addRaw("RAW-INB");
  const inactiveVoided = await addRaw("RAW-INC");
  await receive(inactiveInPeriod, VENDOR_ID, 100, 1.5, "2026-12-03");
  await receive(inactiveOutside, VENDOR_ID, 100, 1.5, "2026-11-30");
  // A voided receipt is not a period receipt, so it does not keep an inactive product in the report.
  await run(voidReceiptCall(await receive(inactiveVoided, VENDOR_ID, 100, 1.5, "2026-12-03")));
  await deactivate(inactiveInPeriod);
  await deactivate(inactiveOutside);
  await deactivate(inactiveVoided);

  const ids = (await report(FROM, TO)).map((r) => r.product_id);
  expect([...ids].sort()).toEqual([inactiveInPeriod, RAW_TOM_ID].sort());
});

it("AC-0002: receipts counts the period receipts: on From and on To count; the day before, the day after, and a voided one do not", async () => {
  await receive(RAW_TOM_ID, VENDOR_ID, 100, 1.5, FROM);
  await receive(RAW_TOM_ID, VENDOR_ID, 100, 1.5, TO);
  await receive(RAW_TOM_ID, VENDOR_ID, 100, 1.5, "2026-11-30");
  await receive(RAW_TOM_ID, VENDOR_ID, 100, 1.5, "2026-12-07");
  // Two voided period receipts whose weight, cost, vendor, and date would each change a figure if counted.
  const low = await addVendor("Low Test Packers");
  const high = await addVendor("High Test Packers");
  await run(voidReceiptCall(await receive(RAW_TOM_ID, low, 900, 0.5, "2026-12-03")));
  await run(voidReceiptCall(await receive(RAW_TOM_ID, high, 900, 9.5, "2026-12-04")));

  const row = await rowFor(RAW_TOM_ID);
  expect(row.receipts).toBe(2);
  expect(row.receipts).toBe((await periodLots(RAW_TOM_ID)).n);
  // Only the receipts on From and To make the figures; the one on To is the latest at the tied cost.
  expect(row).toMatchObject({
    lbs_received: "200.000",
    average_paid: "1.5000",
    lowest_paid: "1.5000",
    lowest_vendor: "Reyes Meats",
    lowest_received: TO,
    highest_paid: "1.5000",
    highest_vendor: "Reyes Meats",
    highest_received: TO,
  });
});

it("AC-0003: lbs_received sums the period receipts' current weight, so a corrected weight counts", async () => {
  const first = await receive(RAW_TOM_ID, VENDOR_ID, 300, 1.68, "2026-12-02");
  await receive(RAW_TOM_ID, VENDOR_ID, 700, 1.8125, "2026-12-04");
  expect((await rowFor(RAW_TOM_ID)).lbs_received).toBe("1000.000");

  await run(correctCall(first, 1.68, 400));
  const row = await rowFor(RAW_TOM_ID);
  expect(row.lbs_received).toBe("1100.000");
  expect(row.lbs_received).toBe((await periodLots(RAW_TOM_ID)).lbs);
});

it("AC-0004: average_paid is weighted by weight, 1.7728 where the plain mean is 1.7463, and 1.6989 after a correction", async () => {
  const first = await receive(RAW_TOM_ID, VENDOR_ID, 300, 1.68, "2026-12-02");
  await receive(RAW_TOM_ID, VENDOR_ID, 700, 1.8125, "2026-12-04");
  // A plain mean of the two costs would be 1.7463.
  expect((await rowFor(RAW_TOM_ID)).average_paid).toBe("1.7728");

  await run(correctCall(first, 1.5, 400));
  expect((await rowFor(RAW_TOM_ID)).average_paid).toBe("1.6989");
});

it("AC-0005: lowest_paid and highest_paid are the least and greatest current cost, and follow a correction", async () => {
  const first = await receive(RAW_TOM_ID, VENDOR_ID, 300, 1.68, "2026-12-02");
  await receive(RAW_TOM_ID, VENDOR_ID, 700, 1.8125, "2026-12-04");
  let row = await rowFor(RAW_TOM_ID);
  expect([row.lowest_paid, row.highest_paid]).toEqual(["1.6800", "1.8125"]);

  await run(correctCall(first, 1.5, 400));
  row = await rowFor(RAW_TOM_ID);
  expect([row.lowest_paid, row.highest_paid]).toEqual(["1.5000", "1.8125"]);
});

it("AC-0006: the lowest and the highest cost each carry the vendor and received date of their own receipt", async () => {
  const north = await addVendor("North Test Packers");
  const south = await addVendor("South Test Meats");
  // The highest cost is the earliest receipt and the lowest a middle one, while the latest receipt
  // has a cost between them, so neither extreme can be picked by date.
  await receive(RAW_TOM_ID, north, 700, 1.8125, "2026-12-02");
  await receive(RAW_TOM_ID, VENDOR_ID, 300, 1.68, "2026-12-03");
  await receive(RAW_TOM_ID, south, 100, 1.75, "2026-12-05");

  const row = await rowFor(RAW_TOM_ID);
  expect([row.lowest_paid, row.lowest_vendor, row.lowest_received]).toEqual(["1.6800", "Reyes Meats", "2026-12-03"]);
  expect([row.highest_paid, row.highest_vendor, row.highest_received]).toEqual([
    "1.8125",
    "North Test Packers",
    "2026-12-02",
  ]);
});

it("AC-0006: on a tie at the lowest and the highest cost, the row names the latest receipt by date, then by the order entered", async () => {
  const north = await addVendor("North Test Packers");
  // Entered in the reverse of their lot numbers' order: the one entered second has the lower number.
  await run(numbered(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.5, "2026-12-03"), "TIE-0002"));
  await run(numbered(receiveCall(RAW_TOM_ID, north, 100, 1.5, "2026-12-03"), "TIE-0001"));
  // Entered last but on an earlier date, so it does not win the tie.
  await run(numbered(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.5, "2026-12-02"), "TIE-0003"));

  const row = await rowFor(RAW_TOM_ID);
  expect([row.lowest_paid, row.lowest_vendor, row.lowest_received]).toEqual([
    "1.5000",
    "North Test Packers",
    "2026-12-03",
  ]);
  expect([row.highest_paid, row.highest_vendor, row.highest_received]).toEqual([
    "1.5000",
    "North Test Packers",
    "2026-12-03",
  ]);
});

it("AC-0007: a product with no period receipt has 0 receipts, 0 lbs, and null for every other figure, vendor, and date", async () => {
  await receive(RAW_TOM_ID, VENDOR_ID, 100, 1.5, "2026-11-30");
  expect(await periodLots(RAW_TOM_ID)).toEqual({ n: 0, lbs: "0" });
  expect(await rowFor(RAW_TOM_ID)).toEqual({
    product_id: RAW_TOM_ID,
    code: "RAW-TOM",
    description: "Turkey Drums TOM (raw)",
    receipts: 0,
    lbs_received: "0",
    average_paid: null,
    lowest_paid: null,
    lowest_vendor: null,
    lowest_received: null,
    highest_paid: null,
    highest_vendor: null,
    highest_received: null,
  });
});

it("AC-0008: the rows run in product code order", async () => {
  const entered = ["RAW-ZED", "RAW-ABC", "RAW-MID"];
  for (const code of entered) await addRaw(code);
  const codes = (await report(FROM, TO)).map((r) => r.code);
  const byCode = await query<{ code: string }>(
    `select code from public.products where kind = 'raw' and active order by code`,
  );
  expect(codes).toEqual(byCode.map((r) => r.code));
  expect(codes).toEqual(["RAW-ABC", "RAW-MID", "RAW-TOM", "RAW-ZED"]);
});

it("AC-0009: a null From or a null To is refused", async () => {
  for (const call of [reportCall(null, TO), reportCall(FROM, null), reportCall(null, null)]) {
    const outcome = await callAsOperator(call);
    expect(outcome.ok, JSON.stringify(call.args)).toBe(false);
    expect(outcome.error).toBe("raw_cost_report: from and to dates are required");
  }
});

it("AC-0010: From after To is refused, and From equal to To is not", async () => {
  const outcome = await callAsOperator(reportCall("2026-12-07", TO));
  expect(outcome.ok).toBe(false);
  expect(outcome.error).toBe("raw_cost_report: from date must be on or before to date");
  expect((await callAsOperator(reportCall(TO, TO))).ok).toBe(true);
});

it("AC-0011: a signed-in user who is not an operator is refused with 42501", async () => {
  await receive(RAW_TOM_ID, VENDOR_ID, 100, 1.5, "2026-12-03");
  const outcome = await callAsNonOperator(reportCall(FROM, TO));
  expect(outcome.ok).toBe(false);
  expect(outcome.code).toBe("42501");
  expect(outcome.error).toBe("raw_cost_report: not allowed (caller is not an operator)");
});

it("AC-0012: public, anon, and service_role hold no EXECUTE on raw_cost_report, and authenticated does", async () => {
  const [row] = await query<{ anon: boolean; service: boolean; authenticated: boolean; pub: number }>(
    `select has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
            has_function_privilege('service_role', p.oid, 'EXECUTE') as service,
            has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated,
            (select count(*)::int from aclexplode(p.proacl) a where a.grantee = 0) as pub
     from pg_proc p where p.oid = 'public.raw_cost_report(date, date)'::regprocedure`,
  );
  expect(row).toEqual({ anon: false, service: false, authenticated: true, pub: 0 });
});

it("AC-0013: raw_cost_report runs as the caller, is stable, and sets search_path to the empty string", async () => {
  const rows = await query(
    `select prosecdef, provolatile, proconfig from pg_proc
     where oid = 'public.raw_cost_report(date, date)'::regprocedure`,
  );
  expect(rows).toEqual([{ prosecdef: false, provolatile: "s", proconfig: ['search_path=""'] }]);
});

it("AC-0014: an operator's call returns its rows inside a transaction set read only", async () => {
  await receive(RAW_TOM_ID, VENDOR_ID, 100, 1.5, "2026-12-03");
  const { read, write } = await inOperatorTransaction(
    async (call) => {
      const read = await call(reportCall(FROM, TO));
      // The same session refuses a write, so the setting reached the call above.
      const write = await call(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.5, "2026-12-04"));
      return { read, write };
    },
    { readOnly: true },
  );
  expect(read.error).toBeUndefined();
  expect(read.rows?.find((r) => r.product_id === RAW_TOM_ID)?.receipts).toBe(1);
  expect(write.ok).toBe(false);
  expect(write.error).toContain("cannot execute");
  expect(await periodLots(RAW_TOM_ID)).toEqual({ n: 1, lbs: "100.000" });
});

it("AC-0015: the report read returns every row past max_rows, each once, in the function's order", async () => {
  const maxRows = Number(/^max_rows\s*=\s*(\d+)/m.exec(readFileSync("supabase/config.toml", "utf8"))?.[1]);
  expect(maxRows).toBeGreaterThan(0);
  // RAW-TOM plus max_rows more active raw products, with codes that sort by their number.
  await query(
    `insert into public.products(code, description, kind)
     select 'RAW-' || lpad(n::text, 5, '0'), 'Test raw ' || n, 'raw' from generate_series(1, $1::int) n`,
    [maxRows],
  );
  const lines = await getRawCostReport(await signInOperator(), { from: FROM, to: TO });
  expect(lines).toHaveLength(maxRows + 1);
  const outcome = await callAsOperator(reportCall(FROM, TO));
  expect(outcome.rows).toHaveLength(maxRows + 1);
  expect(lines.map((l) => l.productId)).toEqual(outcome.rows!.map((r) => r.product_id));
});

it("AC-0016: when the database refuses the call, the report read throws an error that starts with its name and failed:", async () => {
  // The function itself refuses a caller who is not an operator, so no grant changes.
  await expect(getRawCostReport(await signInNonOperator(), { from: FROM, to: TO })).rejects.toThrow(
    /^getRawCostReport failed: raw_cost_report: not allowed \(caller is not an operator\)$/,
  );
});
