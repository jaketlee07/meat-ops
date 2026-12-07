import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createTypedClient } from "../src/lib/supabase.js";
import {
  adjustLot,
  isOperator,
  produceBatch,
  receiveLot,
  recordSale,
  voidReceipt,
  voidSale,
} from "../src/lib/rpc.js";
import { resolveStackEnv } from "./env.js";
import { signInNonOperator, signInOperator, signInPasswordOperator } from "./users.js";
import {
  CUSTOMER_ID,
  PROD_502_ID,
  RAW_TOM_ID,
  VENDOR_ID,
  assertLedgerInvariants,
  closePool,
  insertLocation,
  query,
  resetTestData,
  tableFingerprints,
} from "./db.js";

// Access model, checked against the catalog at run time so a new table, view or
// function is covered without editing this file. Every "refused" assertion also
// reads the tables back through pg: row counts and contents must not change.
// Each role signs in once and the session is reused (the local auth limit is 30
// sign-ins per 5 minutes per IP).

const env = resolveStackEnv();

// Dynamic table and function names, so the generated Database type does not apply.
type Loose = SupabaseClient;
const loose = (c: unknown): Loose => c as Loose;

const MASTER_TABLES = ["vendors", "customers", "products", "fee_types", "product_fees", "business_details", "locations"];
const FIRST_COLUMN_FILTER_FALLBACK = "id";

interface Relation {
  name: string;
  kind: string;
}
interface Fn {
  oid: string;
  name: string;
  args: { name: string; type: string }[];
}

let relations: Relation[];
let tables: Relation[];
let ledgerTables: Relation[];
let functions: Fn[];

let anon: Loose;
let nonOperator: Loose;
let operator: Loose;
let service: Loose;
const exercised = new Set<string>();
let lotId: string;
// Arguments that succeed for an operator in the fixture's current state, one
// entry per operation. A new operation needs an entry here.
let validArgs: Record<string, Record<string, unknown>>;

async function loadCatalog(): Promise<void> {
  relations = await query<Relation>(`
    select c.relname as name, c.relkind as kind
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'p', 'f')
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
    order by 1`);
  tables = relations.filter((r) => r.kind === "r" || r.kind === "p");
  ledgerTables = tables.filter((t) => !MASTER_TABLES.includes(t.name));
  const rows = await query<{ oid: string; name: string; names: string[] | null; types: string[] }>(`
    select p.oid::text as oid, p.proname as name, p.proargnames as names,
           array(select format_type(t, null) from unnest(p.proargtypes) t) as types
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
    order by 2`);
  functions = rows.map((r) => ({
    oid: r.oid,
    name: r.name,
    args: r.types.map((type, i) => ({ name: r.names?.[i] ?? `arg${i + 1}`, type })),
  }));
}

function dummyValue(type: string): unknown {
  switch (type) {
    case "uuid":
      return "00000000-0000-0000-0000-000000000001";
    case "numeric":
    case "integer":
    case "bigint":
    case "smallint":
    case "double precision":
      return 1;
    case "date":
      return "2026-01-01";
    case "boolean":
      return true;
    default:
      return "x";
  }
}

function dummyArgs(fn: Fn): Record<string, unknown> {
  return Object.fromEntries(fn.args.map((a) => [a.name, dummyValue(a.type)]));
}

// Row count and content hash for every public table, read through pg.
const snapshot = tableFingerprints;

async function firstColumn(table: string): Promise<string> {
  const rows = await query<{ name: string }>(
    `select attname as name from pg_attribute
     where attrelid = ('public."' || $1 || '"')::regclass and attnum > 0 and not attisdropped
     order by attnum limit 1`,
    [table],
  );
  return rows[0]?.name ?? FIRST_COLUMN_FILTER_FALLBACK;
}

// One existing row of a table without its identity or generated columns, so a
// write attempt is well formed and only permissions can refuse it.
async function rowTemplate(table: string): Promise<Record<string, unknown>> {
  const rows = await query<{ r: Record<string, unknown> }>(
    `select to_jsonb(t) - coalesce((
        select array_agg(attname::text) from pg_attribute
        where attrelid = ('public."' || $1 || '"')::regclass and attnum > 0 and not attisdropped
          and (attidentity <> '' or attgenerated <> '')), '{}') as r
     from public."${table}" t limit 1`,
    [table],
  );
  const row = { ...(rows[0]?.r ?? {}) };
  if ("id" in row) row.id = randomUUID();
  return row;
}

interface WriteResult {
  error: { code?: string; message: string } | null;
  rows: unknown[];
}

function settle(res: { data: unknown; error: { code?: string; message: string } | null }): WriteResult {
  return { error: res.error, rows: Array.isArray(res.data) ? res.data : [] };
}

function refused(res: WriteResult): boolean {
  return res.error !== null || res.rows.length === 0;
}

async function tryInsert(c: Loose, table: string, row: Record<string, unknown>): Promise<WriteResult> {
  return settle(await c.from(table).insert(row).select());
}
async function tryUpdate(
  c: Loose,
  table: string,
  col: string,
  values: Record<string, unknown>,
): Promise<WriteResult> {
  return settle(await c.from(table).update(values).not(col, "is", null).select());
}
async function tryDelete(c: Loose, table: string, col: string): Promise<WriteResult> {
  return settle(await c.from(table).delete().not(col, "is", null).select());
}

interface Refs {
  productId: string;
  feeTypeId: string;
}

function masterRow(table: string, suffix: string, refs: Refs): Record<string, unknown> {
  switch (table) {
    case "vendors":
      return { name: `Vendor ${suffix}` };
    case "customers":
      return { name: `Customer ${suffix}` };
    case "fee_types":
      return { code: `fee-${suffix}`, name: `Fee ${suffix}`, kind: "processing", sort_order: 99 };
    case "products":
      return { code: `p-${suffix}`, description: `Product ${suffix}`, kind: "raw" };
    case "product_fees":
      return { product_id: refs.productId, fee_type_id: refs.feeTypeId, amount_per_lb: 0.01 };
    case "business_details":
      return { business_name: `Business ${suffix}`, address: "1 Test Way\nTestville", phone: "555-0100" };
    case "locations":
      return { name: `Location ${suffix}` };
    default:
      throw new Error(`no master-data payload for ${table}`);
  }
}

const MASTER_UPDATE: Record<string, { col: string; value: unknown }> = {
  vendors: { col: "name", value: "Vendor renamed" },
  customers: { col: "name", value: "Customer renamed" },
  fee_types: { col: "name", value: "Fee renamed" },
  products: { col: "description", value: "Product renamed" },
  product_fees: { col: "amount_per_lb", value: 0.02 },
  business_details: { col: "phone", value: "555-0101" },
  locations: { col: "name", value: "Location renamed" },
};

// Insert then update one row in each master-data table as `c`, then read each
// change back through pg. business_details holds one record at most, so the
// round empties it through pg before its insert.
async function masterRound(c: Loose): Promise<void> {
  const suffix = randomUUID().slice(0, 8);
  const refs: Refs = { productId: PROD_502_ID, feeTypeId: "" };
  const order = ["vendors", "customers", "fee_types", "products", "product_fees", "business_details", "locations"];
  expect([...order].sort()).toEqual([...MASTER_TABLES].sort());
  for (const table of order) {
    if (table === "business_details") await query("delete from public.business_details");
    const ins = await c.from(table).insert(masterRow(table, suffix, refs)).select().single();
    expect(ins.error, `${table} insert`).toBeNull();
    const row = ins.data as Record<string, unknown>;
    if (table === "fee_types") refs.feeTypeId = String(row.id);
    if (table === "products") refs.productId = String(row.id);

    const key = table === "product_fees" ? { product_id: row.product_id, fee_type_id: row.fee_type_id } : { id: row.id };
    const upd = { ...MASTER_UPDATE[table]! };
    // Location names are unique ignoring case, so each round's rename carries its suffix.
    if (table === "locations") upd.value = `${upd.value} ${suffix}`;
    let q = c.from(table).update({ [upd.col]: upd.value });
    for (const [k, v] of Object.entries(key)) q = q.eq(k, v as string);
    const res = await q.select();
    expect(res.error, `${table} update`).toBeNull();
    expect(res.data, `${table} update rows`).toHaveLength(1);

    const where = Object.keys(key).map((k, i) => `${k} = $${i + 1}`).join(" and ");
    const back = await query<Record<string, unknown>>(
      `select ${upd.col}::text as v from public."${table}" where ${where}`,
      Object.values(key),
    );
    const seen = back[0]?.v;
    expect(typeof upd.value === "number" ? Number(seen) : seen, `${table} read-back`).toBe(upd.value);
  }
}

beforeAll(async () => {
  await loadCatalog();
  anon = loose(createTypedClient(env.apiUrl, env.anonKey));
  service = loose(createTypedClient(env.apiUrl, env.serviceRoleKey));
  nonOperator = loose(await signInNonOperator());
  const operatorTyped = await signInOperator();
  operator = loose(operatorTyped);

  // Fixture: at least one row in every table and view, through the operations.
  await resetTestData();
  const lot = await receiveLot(operatorTyped, {
    productId: RAW_TOM_ID,
    vendorId: VENDOR_ID,
    weightLbs: 1000,
    unitCost: 2,
    received: "2026-05-12",
  });
  exercised.add("receive_lot");
  lotId = lot.id;
  await produceBatch(operatorTyped, {
    finishedProductId: PROD_502_ID,
    rawLbsIn: 500,
    productionDate: "2026-05-13",
  });
  exercised.add("produce_batch");
  // Reverse a batch: one batch reversed here so the operation is exercised, and
  // one left for the valid arguments below. Nothing sold draws from either.
  const reversedBatch = await produceBatch(operatorTyped, {
    finishedProductId: PROD_502_ID,
    rawLbsIn: 10,
    productionDate: "2026-05-13",
  });
  const fixtureReversal = await loose(operatorTyped).rpc("reverse_batch", {
    p_batch_id: reversedBatch.id,
    p_reason: "access fixture",
  });
  expect(fixtureReversal.error, "operator reverse_batch").toBeNull();
  exercised.add("reverse_batch");
  const toReverse = await produceBatch(operatorTyped, {
    finishedProductId: PROD_502_ID,
    rawLbsIn: 10,
    productionDate: "2026-05-13",
  });
  await recordSale(operatorTyped, {
    finishedProductId: PROD_502_ID,
    lbs: 100,
    pricePerLb: 5,
    customerId: CUSTOMER_ID,
    saleDate: "2026-05-14",
  });
  exercised.add("record_sale");

  // Corrections: a lot adjustment row, a void lot, and a void sale. The first
  // sale stays non-void, so the trace view keeps a row.
  const adjusted = await receiveLot(operatorTyped, {
    productId: RAW_TOM_ID,
    vendorId: VENDOR_ID,
    weightLbs: 800,
    unitCost: 3,
    received: "2026-05-12",
  });
  await adjustLot(operatorTyped, { lotId: adjusted.id, newRemainingLbs: 700, reason: "count" });
  exercised.add("adjust_lot");
  // Correct a receipt: one correction row, so the table has a row to read.
  const corrected = await receiveLot(operatorTyped, {
    productId: RAW_TOM_ID,
    vendorId: VENDOR_ID,
    weightLbs: 60,
    unitCost: 2,
    received: "2026-05-12",
  });
  const fixtureCorrection = await loose(operatorTyped).rpc("correct_receipt", {
    p_lot_id: corrected.id,
    p_unit_cost: 2.25,
    p_weight_lbs: 60,
    p_reason: "access fixture",
  });
  expect(fixtureCorrection.error, "operator correct_receipt").toBeNull();
  exercised.add("correct_receipt");
  const doomed = await receiveLot(operatorTyped, {
    productId: RAW_TOM_ID,
    vendorId: VENDOR_ID,
    weightLbs: 100,
    unitCost: 3,
    received: "2026-05-12",
  });
  await voidReceipt(operatorTyped, doomed.id, "access fixture");
  exercised.add("void_receipt");
  const wrongSale = await recordSale(operatorTyped, {
    finishedProductId: PROD_502_ID,
    lbs: 10,
    pricePerLb: 5,
    saleDate: "2026-05-14",
  });
  await voidSale(operatorTyped, wrongSale.id, "access fixture");
  exercised.add("void_sale");
  expect(await isOperator(operatorTyped), "operator passes check_operator").toBe(true);
  exercised.add("check_operator");

  // Pricing: the two writes and the what-if, each called once as the operator.
  const setTarget = await loose(operatorTyped).rpc("set_target_margin", {
    p_product_id: PROD_502_ID,
    p_target_percent: 20,
  });
  expect(setTarget.error, "operator set_target_margin").toBeNull();
  exercised.add("set_target_margin");
  const setPrice = await loose(operatorTyped).rpc("set_list_price", {
    p_product_id: PROD_502_ID,
    p_price_per_lb: 5,
  });
  expect(setPrice.error, "operator set_list_price").toBeNull();
  exercised.add("set_list_price");
  const setRate = await loose(operatorTyped).rpc("set_labor_rate", { p_rate: 20 });
  expect(setRate.error, "operator set_labor_rate").toBeNull();
  exercised.add("set_labor_rate");
  // Alerts: a list price below the 20% target opens a margin alert, so the
  // alerts table has a row; the price then goes back to 5.
  const lowPrice = await loose(operatorTyped).rpc("set_list_price", {
    p_product_id: PROD_502_ID,
    p_price_per_lb: 3,
  });
  expect(lowPrice.error, "operator set_list_price below target").toBeNull();
  const watched = await loose(operatorTyped).rpc("refresh_alerts", { p_today: "2026-05-20" });
  expect(watched.error, "operator refresh_alerts").toBeNull();
  exercised.add("refresh_alerts");
  // Digest: one day claimed and finished, and a second day left claimed for
  // the valid finish_digest call below.
  const started = await loose(operatorTyped).rpc("start_digest", { p_date: "2026-05-20", p_automatic: false });
  expect(started.error, "operator start_digest").toBeNull();
  exercised.add("start_digest");
  const finished = await loose(operatorTyped).rpc("finish_digest", {
    p_date: "2026-05-20",
    p_paragraphs: ["Access fixture digest."],
    p_failure_kind: null,
  });
  expect(finished.error, "operator finish_digest").toBeNull();
  exercised.add("finish_digest");
  const claimedForFinish = await loose(operatorTyped).rpc("start_digest", { p_date: "2026-05-21", p_automatic: false });
  expect(claimedForFinish.error, "operator start_digest for the valid finish").toBeNull();
  // Reprice and dismiss: the margin alert the watch opened is repriced, and a
  // price alert row, added as postgres because no cost move makes one here, is dismissed.
  const [marginAlert] = await query<{ id: string }>(
    "select id::text as id from public.alerts where type = 'margin_below_target' and status = 'open'",
  );
  expect(marginAlert, "the watch opened a margin alert").toBeDefined();
  const repriced = await loose(operatorTyped).rpc("apply_alert_price", {
    p_alert_id: marginAlert?.id,
    p_price_per_lb: 3.5,
  });
  expect(repriced.error, "operator apply_alert_price").toBeNull();
  exercised.add("apply_alert_price");
  const addOpenAlert = async (type: string, productId = PROD_502_ID): Promise<string> =>
    (
      await query<{ id: string }>(
        `insert into public.alerts(type, severity, product_id, facts)
         values ($1, 'low', $2, '{}'::jsonb) returning id::text as id`,
        [type, productId],
      )
    )[0]!.id;
  const dismissedAlert = await loose(operatorTyped).rpc("dismiss_alert", { p_alert_id: await addOpenAlert("price_stale") });
  expect(dismissedAlert.error, "operator dismiss_alert").toBeNull();
  exercised.add("dismiss_alert");
  // Open alerts for the valid arguments below; the valid refresh_alerts call
  // comes after both calls that use them.
  const toReprice = await addOpenAlert("margin_below_target");
  const toDismiss = await addOpenAlert("low_stock", RAW_TOM_ID);
  const backPrice = await loose(operatorTyped).rpc("set_list_price", {
    p_product_id: PROD_502_ID,
    p_price_per_lb: 5,
  });
  expect(backPrice.error, "operator set_list_price back").toBeNull();
  const whatIf = await loose(operatorTyped).rpc("price_what_if", {
    p_raw_product_id: RAW_TOM_ID,
    p_raw_cost_per_lb: 2,
  });
  expect(whatIf.error, "operator price_what_if").toBeNull();
  exercised.add("price_what_if");
  const costReport = await loose(operatorTyped).rpc("raw_cost_report", {
    p_from: "2026-05-01",
    p_to: "2026-05-31",
  });
  expect(costReport.error, "operator raw_cost_report").toBeNull();
  exercised.add("raw_cost_report");

  // Invoice drafts: each of the three functions called once as the operator,
  // then two more waiting drafts for the valid arguments below.
  const draftArgs = {
    p_source: "text",
    p_capture_text: "5000 lbs RAW-TOM from Reyes Meats at 1.68",
    p_captured_on: "2026-10-09",
    p_model: "access-fixture",
    p_lines: [
      {
        words: "TKY DRUMS 40#",
        product_id: RAW_TOM_ID,
        vendor_id: VENDOR_ID,
        weight_lbs: "5000",
        unit_cost: "1.68",
        received_date: "2026-10-01",
        unsure: [],
      },
    ],
  };
  const makeDraft = async (): Promise<{ id: string; lineId: string }> => {
    const created = await loose(operatorTyped).rpc("create_import_draft", draftArgs);
    expect(created.error, "operator create_import_draft").toBeNull();
    const id = String((created.data as { id: string }).id);
    const [line] = await query<{ id: string }>("select id from import_draft_lines where import_draft_id = $1", [id]);
    return { id, lineId: line!.id };
  };
  exercised.add("create_import_draft");
  const savedDraft = await makeDraft();
  const confirmed = await loose(operatorTyped).rpc("confirm_import_draft", {
    p_draft_id: savedDraft.id,
    p_lines: [
      {
        line_id: savedDraft.lineId,
        product_id: RAW_TOM_ID,
        vendor_id: VENDOR_ID,
        weight_lbs: "5",
        unit_cost: "1.68",
        received_date: "2026-10-01",
      },
    ],
  });
  expect(confirmed.error, "operator confirm_import_draft").toBeNull();
  exercised.add("confirm_import_draft");
  const discardedDraft = await makeDraft();
  const discarded = await loose(operatorTyped).rpc("discard_import_draft", { p_draft_id: discardedDraft.id });
  expect(discarded.error, "operator discard_import_draft").toBeNull();
  exercised.add("discard_import_draft");
  const toConfirm = await makeDraft();
  const toDiscard = await makeDraft();

  // Targets that stay valid: an untouched lot to void, a sale to void, a lot to adjust.
  const untouched = await receiveLot(operatorTyped, {
    productId: RAW_TOM_ID,
    vendorId: VENDOR_ID,
    weightLbs: 50,
    unitCost: 2,
    received: "2026-05-12",
  });
  const spare = await recordSale(operatorTyped, {
    finishedProductId: PROD_502_ID,
    lbs: 5,
    pricePerLb: 5,
    saleDate: "2026-05-14",
  });
  // Lot locations: the first lot moves to one made-up location, and the valid
  // arguments move it to the other.
  const shelfA = await insertLocation("Shelf A");
  const shelfB = await insertLocation("Shelf B");
  const moved = await loose(operatorTyped).rpc("move_lot", {
    p_kind: "raw",
    p_stock_id: lotId,
    p_location_id: shelfA,
  });
  expect(moved.error, "operator move_lot").toBeNull();
  exercised.add("move_lot");
  validArgs = {
    receive_lot: {
      p_product_id: RAW_TOM_ID,
      p_vendor_id: VENDOR_ID,
      p_weight_lbs: 10,
      p_unit_cost: 2,
      p_received: "2026-05-12",
    },
    produce_batch: {
      p_finished_product_id: PROD_502_ID,
      p_raw_lbs_in: 10,
      p_production_date: "2026-05-20",
    },
    record_sale: {
      p_finished_product_id: PROD_502_ID,
      p_lbs: 10,
      p_price_per_lb: 5,
      p_sale_date: "2026-05-21",
    },
    void_receipt: { p_lot_id: untouched.id, p_reason: "access test" },
    void_sale: { p_sale_id: spare.id, p_reason: "access test" },
    adjust_lot: { p_lot_id: adjusted.id, p_new_remaining_lbs: 600, p_reason: "count" },
    correct_receipt: {
      p_lot_id: corrected.id,
      p_unit_cost: 2.5,
      p_weight_lbs: 60,
      p_reason: "access test",
    },
    reverse_batch: { p_batch_id: toReverse.id, p_reason: "access test" },
    check_operator: {},
    set_target_margin: { p_product_id: PROD_502_ID, p_target_percent: 25 },
    set_list_price: { p_product_id: PROD_502_ID, p_price_per_lb: 6 },
    set_labor_rate: { p_rate: 18.5 },
    price_what_if: { p_raw_product_id: RAW_TOM_ID, p_raw_cost_per_lb: 2.5 },
    raw_cost_report: { p_from: "2026-05-01", p_to: "2026-05-31" },
    refresh_alerts: { p_today: "2026-05-20" },
    apply_alert_price: { p_alert_id: toReprice, p_price_per_lb: 5 },
    dismiss_alert: { p_alert_id: toDismiss },
    start_digest: { p_date: "2026-05-20", p_automatic: false },
    finish_digest: { p_date: "2026-05-21", p_paragraphs: ["Valid digest."], p_failure_kind: null },
    create_import_draft: draftArgs,
    confirm_import_draft: {
      p_draft_id: toConfirm.id,
      p_lines: [
        {
          line_id: toConfirm.lineId,
          product_id: RAW_TOM_ID,
          vendor_id: VENDOR_ID,
          weight_lbs: "5",
          unit_cost: "1.68",
          received_date: "2026-10-01",
        },
      ],
    },
    discard_import_draft: { p_draft_id: toDiscard.id },
    move_lot: { p_kind: "raw", p_stock_id: lotId, p_location_id: shelfB },
  };
});

afterAll(async () => {
  await closePool();
});

describe("Access model", () => {
  afterEach(async () => {
    await assertLedgerInvariants();
  });

  it("AC-0001: anon reads no relation, calls no function, and sees no GraphQL collection", async () => {
    expect(relations.length).toBeGreaterThan(0);
    expect(functions.length).toBeGreaterThan(0);
    const before = await snapshot();

    for (const r of relations) {
      const res = await anon.from(r.name).select("*").limit(1);
      expect(res.error?.code, `anon read ${r.name}`).toBe("42501");
    }
    for (const fn of functions) {
      const res = await anon.rpc(fn.name, dummyArgs(fn));
      expect(res.error?.code, `anon rpc ${fn.name}`).toBe("42501");
    }
    expect(await snapshot()).toEqual(before);

    const response = await fetch(`${env.apiUrl}/graphql/v1`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        apikey: env.anonKey,
        authorization: `Bearer ${env.anonKey}`,
      },
      body: JSON.stringify({
        query: "{ __schema { queryType { fields { name } } mutationType { fields { name } } } }",
      }),
    });
    const body = (await response.json()) as {
      data?: {
        __schema: {
          queryType: { fields: { name: string }[] } | null;
          mutationType: { fields: { name: string }[] } | null;
        };
      };
    };
    expect(body.data, "GraphQL introspection answered").toBeDefined();
    const schema = body.data!.__schema;
    const fields = [...(schema.queryType?.fields ?? []), ...(schema.mutationType?.fields ?? [])].map(
      (f) => f.name.toLowerCase().replace(/_/g, ""),
    );
    for (const r of relations) {
      const base = r.name.toLowerCase().replace(/_/g, "");
      expect(
        fields.filter((f) => f.startsWith(base) && f.includes("collection")),
        `GraphQL collection for ${r.name}`,
      ).toEqual([]);
    }
    for (const fn of functions) {
      expect(fields, `GraphQL field for ${fn.name}`).not.toContain(fn.name.toLowerCase().replace(/_/g, ""));
    }
  });

  it("AC-0002, AC-0003, AC-0005: a signed-in non-operator reads nothing and calls no operation", async () => {
    const before = await snapshot();
    for (const r of relations) {
      const res = await nonOperator.from(r.name).select("*").limit(1);
      const denied = res.error?.code === "42501";
      expect(denied || (res.data ?? []).length === 0, `non-operator read ${r.name}`).toBe(true);
    }
    for (const fn of functions) {
      // Arguments that would succeed for an operator, so only the caller check can refuse.
      expect(validArgs[fn.name], `fixture has valid arguments for ${fn.name}`).toBeDefined();
      const res = await nonOperator.rpc(fn.name, validArgs[fn.name]!);
      expect(res.error?.code, `non-operator rpc ${fn.name}`).toBe("42501");
    }
    expect(await snapshot()).toEqual(before);
  });

  it("AC-0005: the operator's call succeeds with the same arguments", async () => {
    for (const fn of functions) {
      const res = await operator.rpc(fn.name, validArgs[fn.name]!);
      expect(res.error, `operator rpc ${fn.name}`).toBeNull();
    }
  });

  it("AC-0004: the operator reads at least one row from every table and view and runs every operation", async () => {
    for (const r of relations) {
      const res = await operator.from(r.name).select("*").limit(1);
      expect(res.error, `operator read ${r.name}`).toBeNull();
      expect((res.data ?? []).length, `operator rows in ${r.name}`).toBeGreaterThanOrEqual(1);
    }
    // The fixture calls each operation through the operator session. A new
    // function needs a valid call added to the fixture.
    for (const fn of functions) {
      expect(exercised.has(fn.name), `fixture exercises ${fn.name}`).toBe(true);
    }
  });

  it("AC-0052: anon and service_role cannot execute any public function", async () => {
    for (const fn of functions) {
      const [row] = await query<{ anon: boolean; service: boolean }>(
        `select has_function_privilege('anon', $1::oid, 'EXECUTE') as anon,
                has_function_privilege('service_role', $1::oid, 'EXECUTE') as service`,
        [fn.oid],
      );
      expect(row?.anon, `anon EXECUTE on ${fn.name}`).toBe(false);
      expect(row?.service, `service_role EXECUTE on ${fn.name}`).toBe(false);
      const res = await service.rpc(fn.name, dummyArgs(fn));
      expect(res.error?.code, `service_role rpc ${fn.name}`).toBe("42501");
    }
  });

  it("AC-0055: service_role inserts then updates a row in each master-data table", async () => {
    await masterRound(service);
  });

  it("AC-0008: the operator inserts then updates a row in each master-data table", async () => {
    await masterRound(operator);
  });

  // Two snapshots per ledger table and role, so the time grows with each ledger table.
  it("AC-0006, AC-0007, AC-0009: direct writes to ledger tables are refused for every role", async () => {
    const roles: [string, Loose][] = [
      ["anon", anon],
      ["non-operator", nonOperator],
      ["operator", operator],
      ["service_role", service],
    ];
    for (const t of ledgerTables) {
      const col = await firstColumn(t.name);
      const template = await rowTemplate(t.name);
      const updateCol = Object.keys(template).find((k) => k !== col) ?? col;
      const updateValues = { [updateCol]: template[updateCol] ?? null };
      for (const [role, c] of roles) {
        const before = await snapshot();
        for (const [verb, res] of [
          ["insert", await tryInsert(c, t.name, template)],
          ["update", await tryUpdate(c, t.name, col, updateValues)],
          ["delete", await tryDelete(c, t.name, col)],
        ] as const) {
          expect(refused(res), `${role} ${verb} ${t.name}`).toBe(true);
          expect(res.error?.code, `${role} ${verb} ${t.name} code`).toBe("42501");
        }
        expect(await snapshot(), `${role} left ${t.name} unchanged`).toEqual(before);
      }
    }
  }, 30_000);

  it("AC-0006, AC-0007, AC-0009: master-data writes are refused to anon and non-operators, and deletes to every role", async () => {
    const [cutting] = await query<{ id: string }>("select id from fee_types where code = 'cutting'");
    const refs: Refs = { productId: PROD_502_ID, feeTypeId: cutting!.id };
    const suffix = randomUUID().slice(0, 8);

    for (const t of MASTER_TABLES) {
      const col = await firstColumn(t);
      const upd = MASTER_UPDATE[t]!;
      for (const [role, c] of [["anon", anon], ["non-operator", nonOperator]] as [string, Loose][]) {
        const before = await snapshot();
        const results = [
          ["insert", await tryInsert(c, t, masterRow(t, `${role}-${suffix}`, refs))],
          ["update", await tryUpdate(c, t, col, { [upd.col]: upd.value })],
          ["delete", await tryDelete(c, t, col)],
        ] as const;
        for (const [verb, res] of results) expect(refused(res), `${role} ${verb} ${t}`).toBe(true);
        expect(await snapshot(), `${role} left ${t} unchanged`).toEqual(before);
      }
      for (const [role, c] of [["operator", operator], ["service_role", service]] as [string, Loose][]) {
        const before = await snapshot();
        const res = await tryDelete(c, t, col);
        expect(refused(res), `${role} delete ${t}`).toBe(true);
        expect(await snapshot(), `${role} left ${t} unchanged`).toEqual(before);
      }
    }
  });

  it("AC-0012: no role can update lots.unit_cost directly", async () => {
    const roles: [string, Loose][] = [
      ["anon", anon],
      ["non-operator", nonOperator],
      ["operator", operator],
      ["service_role", service],
    ];
    const [original] = await query<{ unit_cost: string }>("select unit_cost from lots where id = $1", [lotId]);
    for (const [role, c] of roles) {
      const before = await snapshot();
      const res = settle(await c.from("lots").update({ unit_cost: 99 }).eq("id", lotId).select());
      expect(refused(res), `${role} update lots.unit_cost`).toBe(true);
      const [after] = await query<{ unit_cost: string }>("select unit_cost from lots where id = $1", [lotId]);
      expect(after?.unit_cost, `${role} left unit_cost`).toBe(original?.unit_cost);
      expect(await snapshot(), `${role} left tables unchanged`).toEqual(before);
    }
  });

  it("AC-0010: sign-up is refused and creates no user", async () => {
    const email = `signup-${randomUUID().slice(0, 8)}@meat-ops.test`;
    const { data, error } = await anon.auth.signUp({ email, password: "a-long-enough-password-1" });
    expect(error?.status).toBe(422);
    expect(error?.code).toBe("signup_disabled");
    expect(data.user).toBeNull();
    const rows = await query("select 1 from auth.users where email = $1", [email]);
    expect(rows).toEqual([]);
  });

  it("AC-0011: the password floor is 12 characters", async () => {
    const client = loose(await signInPasswordOperator());
    const tooShort = await client.auth.updateUser({ password: "eleven-char" });
    expect("eleven-char".length).toBe(11);
    expect(tooShort.error).not.toBeNull();

    const ok = await client.auth.updateUser({ password: "twelve-chars" });
    expect("twelve-chars".length).toBe(12);
    expect(ok.error).toBeNull();
  });
});
