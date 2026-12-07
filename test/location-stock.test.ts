import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { listLocations, listLocationStock, listStockLots } from "../src/lib/home.js";
import { createTypedClient, type TypedClient } from "../src/lib/supabase.js";
import { PAGE_SIZE } from "../src/lib/trace.js";
import {
  PROD_502_ID,
  RAW_TOM_ID,
  VENDOR_ID,
  adjustCall,
  assertLedgerInvariants,
  callAsOperator,
  closePool,
  correctCall,
  idOf,
  insertLocation,
  moveCall,
  produceCall,
  query,
  receiveCall,
  resetTestData,
  reverseCall,
  saleCall,
  voidReceiptCall,
  voidSaleCall,
  type OpCall,
} from "./db.js";
import { resolveStackEnv } from "./env.js";
import { signInNonOperator, signInOperator } from "./users.js";

// Lot locations T2: each Stock by lot row's location, and the lbs at each
// location. Every name and figure is made up. Lbs are compared in SQL or read
// back as the view's own text, so no figure goes through JavaScript arithmetic.

const env = resolveStackEnv();

let operator: SupabaseClient;
let nonOperator: SupabaseClient;
let anon: SupabaseClient;
let service: SupabaseClient;

beforeAll(async () => {
  operator = (await signInOperator()) as unknown as SupabaseClient;
  nonOperator = (await signInNonOperator()) as unknown as SupabaseClient;
  anon = createTypedClient(env.apiUrl, env.anonKey) as unknown as SupabaseClient;
  service = createTypedClient(env.apiUrl, env.serviceRoleKey) as unknown as SupabaseClient;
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

async function run(call: OpCall): Promise<string> {
  const outcome = await callAsOperator(call);
  if (!outcome.ok) throw new Error(`${call.fn}: ${outcome.error}`);
  return idOf(outcome);
}

const finishedLotOf = async (batchId: string) =>
  String((await query<{ id: string }>("select id from public.finished_goods where batch_id = $1", [batchId]))[0]!.id);

// Each product's rows as text, ordered by location name with no location last.
const locationStock = (productId: string) =>
  query<{ location: string | null; lbs: string }>(
    `select location, lbs::text as lbs from public.v_location_stock
     where product_id = $1 order by location nulls last`,
    [productId],
  );

// AC-0022's checks, compared exactly in the database: a product's lbs across
// its rows equal its lbs on hand, a product with none has no row, each
// product and location has one row, and each row is the sum of its
// v_stock_lots lines at that location.
async function expectLocationStockAddsUp(step: string): Promise<void> {
  const unbalanced = await query(`
    select p.product_id, p.lbs_on_hand::text, s.lbs::text
    from public.v_stock_on_hand p
    left join (select product_id, sum(lbs) as lbs from public.v_location_stock group by product_id) s
      on s.product_id = p.product_id
    where coalesce(s.lbs, 0) <> p.lbs_on_hand
       or (p.lbs_on_hand = 0) <> (s.product_id is null)`);
  expect(unbalanced, `${step}: each product's lbs across locations equal its lbs on hand`).toEqual([]);

  const orphans = await query(`
    select s.product_id from public.v_location_stock s
    where not exists (select 1 from public.v_stock_on_hand p where p.product_id = s.product_id)`);
  expect(orphans, `${step}: every row's product is in v_stock_on_hand`).toEqual([]);

  const repeated = await query(`
    select product_id, location_id from public.v_location_stock
    group by product_id, location_id having count(*) > 1`);
  expect(repeated, `${step}: one row per product and location`).toEqual([]);

  const differing = await query(`
    (select product_id, location_id, location, lbs from public.v_location_stock
     except
     select product_id, location_id, location, sum(lbs_left) from public.v_stock_lots
     group by product_id, location_id, location)
    union all
    (select product_id, location_id, location, sum(lbs_left) from public.v_stock_lots
     group by product_id, location_id, location
     except
     select product_id, location_id, location, lbs from public.v_location_stock)`);
  expect(differing, `${step}: each row sums its lines at that location`).toEqual([]);
}

describe("Stock by lot's location", () => {
  it("AC-0021: each row's location_id and location are its latest move's, and empty with no move", async () => {
    const cooler = await insertLocation("Cooler A");
    const freezer = await insertLocation("Freezer");
    const lotA = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 600, 1.7, "2026-10-01"));
    const lotB = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 500, 1.8, "2026-10-02"));
    const batch = await run(produceCall(PROD_502_ID, 100, null, "2026-10-03"));
    const finished = await finishedLotOf(batch);
    await run(moveCall("raw", lotA, cooler));
    await run(moveCall("raw", lotA, freezer));
    await run(moveCall("finished", finished, cooler));

    const rows = await query<{ stock_id: string; kind: string; location_id: string | null; location: string | null }>(
      "select stock_id, kind, location_id, location from public.v_stock_lots order by kind, stock_date",
    );
    expect(rows).toEqual([
      { stock_id: finished, kind: "finished", location_id: cooler, location: "Cooler A" },
      { stock_id: lotA, kind: "raw", location_id: freezer, location: "Freezer" },
      { stock_id: lotB, kind: "raw", location_id: null, location: null },
    ]);

    const mismatched = await query(`
      select s.stock_id from public.v_stock_lots s
      left join public.v_lot_locations l on l.kind = s.kind and l.stock_id = s.stock_id
      where s.location_id is distinct from l.location_id or s.location is distinct from l.location`);
    expect(mismatched).toEqual([]);

    const columns = await query<{ column_name: string }>(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'v_stock_lots' order by ordinal_position`,
    );
    expect(columns.map((c) => c.column_name)).toEqual([
      "stock_id",
      "kind",
      "product_id",
      "code",
      "description",
      "number",
      "vendor",
      "stock_date",
      "draw_rank",
      "lbs_left",
      "cost_per_lb",
      "value",
      "location_id",
      "location",
    ]);
  });
});

describe("lbs at each location", () => {
  it("AC-0022: the lbs at each location add up to each product's lbs on hand after every kind of change", async () => {
    const cooler = await insertLocation("Cooler A");
    const freezer = await insertLocation("Freezer");
    await expectLocationStockAddsUp("no stock");
    expect(await query("select 1 from public.v_location_stock")).toEqual([]);

    const lotA = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 600, 1.7, "2026-10-01"));
    const lotB = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 500, 1.8, "2026-10-02"));
    await expectLocationStockAddsUp("a receipt");
    expect(await locationStock(RAW_TOM_ID)).toEqual([{ location: null, lbs: "1100.000" }]);

    await run(moveCall("raw", lotA, cooler));
    await expectLocationStockAddsUp("a move");
    expect(await locationStock(RAW_TOM_ID)).toEqual([
      { location: "Cooler A", lbs: "600.000" },
      { location: null, lbs: "500.000" },
    ]);

    const batch = await run(produceCall(PROD_502_ID, 700, null, "2026-10-03"));
    await expectLocationStockAddsUp("a batch");
    expect(await locationStock(RAW_TOM_ID)).toEqual([{ location: null, lbs: "400.000" }]);
    await run(moveCall("finished", await finishedLotOf(batch), freezer));
    await expectLocationStockAddsUp("a finished move");

    const sale = await run(saleCall(PROD_502_ID, 100, 3.29, "2026-10-04"));
    await expectLocationStockAddsUp("a sale");

    const doomed = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 50, 1.9, "2026-10-05"));
    await run(moveCall("raw", doomed, cooler));
    await run(voidReceiptCall(doomed));
    await expectLocationStockAddsUp("a voided receipt");

    await run(voidSaleCall(sale));
    await expectLocationStockAddsUp("a voided sale");

    await run(correctCall(lotB, 1.85, 450));
    await expectLocationStockAddsUp("a corrected receipt");

    await run(moveCall("raw", lotB, freezer));
    await run(adjustCall(lotB, 300));
    await expectLocationStockAddsUp("a lot adjusted down");
    expect(await locationStock(RAW_TOM_ID)).toEqual([{ location: "Freezer", lbs: "300.000" }]);

    const second = await run(produceCall(PROD_502_ID, 100, null, "2026-10-06"));
    await run(moveCall("finished", await finishedLotOf(second), cooler));
    await run(reverseCall(second));
    await expectLocationStockAddsUp("a reversed batch");

    expect(await query("select 1 from public.v_location_stock where lbs <= 0")).toEqual([]);
  });
});

describe("access", () => {
  async function privileges(relation: string): Promise<Record<string, string[]>> {
    const rows = await query<{ grantee: string; privilege: string }>(
      `select coalesce(r.rolname, 'public') as grantee, a.privilege_type as privilege
       from pg_class c
       cross join lateral aclexplode(c.relacl) a
       left join pg_roles r on r.oid = a.grantee
       where c.oid = $1::regclass
       order by 1, 2`,
      [`public.${relation}`],
    );
    const out: Record<string, string[]> = {};
    for (const row of rows) (out[row.grantee] ??= []).push(row.privilege);
    return out;
  }

  it.each(["v_stock_lots", "v_location_stock"])(
    "AC-0023: %s runs as the caller and grants select to authenticated and service_role only",
    async (view) => {
      const [row] = await query<{ reloptions: string[] }>("select reloptions from pg_class where oid = $1::regclass", [
        `public.${view}`,
      ]);
      expect(row?.reloptions).toEqual(["security_invoker=true"]);
      const granted = await privileges(view);
      expect(granted.authenticated).toEqual(["SELECT"]);
      expect(granted.service_role).toEqual(["SELECT"]);
      expect(granted.anon).toBeUndefined();
      expect(granted.public).toBeUndefined();
    },
  );

  it("AC-0008: a non-operator reads no row of v_location_stock, anon is refused, and the operator and service_role read it", async () => {
    const lot = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 600, 1.7, "2026-10-01"));
    await run(moveCall("raw", lot, await insertLocation("Cooler A")));
    const denied = await anon.from("v_location_stock").select("*");
    expect(denied.error?.code).toBe("42501");
    const none = await nonOperator.from("v_location_stock").select("*");
    expect(none.error).toBeNull();
    expect(none.data).toEqual([]);
    for (const [role, client] of [
      ["operator", operator],
      ["service_role", service],
    ] as const) {
      const read = await client.from("v_location_stock").select("*");
      expect(read.error, role).toBeNull();
      expect((read.data ?? []).length, role).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("the reads", () => {
  it("AC-0024: each listStockLots line carries its row's location, null with none", async () => {
    const cooler = await insertLocation("Cooler A");
    const lotA = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 600, 1.7, "2026-10-01"));
    const lotB = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 500, 1.8, "2026-10-02"));
    const batch = await run(produceCall(PROD_502_ID, 100, null, "2026-10-03"));
    const finished = await finishedLotOf(batch);
    await run(moveCall("raw", lotB, cooler));
    await run(moveCall("finished", finished, cooler));
    const lines = await listStockLots(operator as unknown as TypedClient);
    expect(lines.map((line) => [line.stockId, line.locationId, line.location])).toEqual([
      [finished, cooler, "Cooler A"],
      [lotA, null, null],
      [lotB, cooler, "Cooler A"],
    ]);
  });

  it("AC-0025: listLocations returns every location once, by name ignoring letter case, not in insert order", async () => {
    const ids: Record<string, string> = {};
    for (const name of ["cooler", "Bay 2", "apple room", "Dock"]) ids[name] = await insertLocation(name);
    const locations = await listLocations(operator as unknown as TypedClient);
    expect(locations).toEqual([
      { id: ids["apple room"], name: "apple room" },
      { id: ids["Bay 2"], name: "Bay 2" },
      { id: ids.cooler, name: "cooler" },
      { id: ids.Dock, name: "Dock" },
    ]);
  });

  it("AC-0025: listLocationStock returns every v_location_stock row once", async () => {
    const cooler = await insertLocation("Cooler A");
    const lotA = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 600, 1.7, "2026-10-01"));
    await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 500, 1.8, "2026-10-02"));
    await run(produceCall(PROD_502_ID, 100, null, "2026-10-03"));
    await run(moveCall("raw", lotA, cooler));
    const rows = await listLocationStock(operator as unknown as TypedClient);
    const view = await query<{ product_id: string; location_id: string | null; location: string | null; lbs: string }>(
      "select product_id, location_id, location, lbs::text as lbs from public.v_location_stock",
    );
    expect(rows).toHaveLength(3);
    const key = (productId: string, locationId: string | null) => `${productId}/${locationId ?? ""}`;
    expect(new Map(rows.map((row) => [key(row.productId, row.locationId), [row.location, String(row.lbs)]]))).toEqual(
      new Map(view.map((row) => [key(row.product_id, row.location_id), [row.location, String(Number(row.lbs))]])),
    );
  });

  it("AC-0025: listLocations reads both pages a stand-in client answers, ties on name broken by id", async () => {
    const total = PAGE_SIZE + 3;
    const rows = Array.from({ length: total }, (_, k) => ({
      id: `id-${String(k).padStart(5, "0")}`,
      name: k === total - 1 ? "BAY" : k === total - 2 ? "bay" : `Spot ${String(total - k).padStart(5, "0")}`,
    }));
    // The tie arrives out of id order, so only the id rule can put it right.
    const [early, late] = [rows[total - 2]!, rows[total - 1]!];
    [early.id, late.id] = [late.id, early.id];
    const { client, calls } = pagedClient(rows);
    const locations = await listLocations(client);
    expect(calls()).toBe(2);
    expect(locations).toHaveLength(total);
    expect(new Set(locations.map((l) => l.id)).size).toBe(total);
    expect(locations.slice(0, 2)).toEqual([
      { id: `id-${String(total - 2).padStart(5, "0")}`, name: "BAY" },
      { id: `id-${String(total - 1).padStart(5, "0")}`, name: "bay" },
    ]);
    expect(locations[2]?.name).toBe(`Spot ${String(3).padStart(5, "0")}`);
  });

  it("AC-0025: listLocationStock reads both pages a stand-in client answers", async () => {
    const total = PAGE_SIZE + 3;
    const rows = Array.from({ length: total }, (_, k) => ({
      product_id: `product-${String(k).padStart(5, "0")}`,
      location_id: k % 2 === 0 ? null : `location-${k}`,
      location: k % 2 === 0 ? null : `Spot ${k}`,
      lbs: k + 1,
    }));
    const { client, calls } = pagedClient(rows);
    const stock = await listLocationStock(client);
    expect(calls()).toBe(2);
    expect(stock).toEqual(
      rows.map((row) => ({
        productId: row.product_id,
        locationId: row.location_id,
        location: row.location,
        lbs: row.lbs,
      })),
    );
  });

  it("AC-0026: listLocations and listLocationStock each throw with their own prefix when the database refuses the read", async () => {
    const client = operator as unknown as TypedClient;
    for (const [relation, read, prefix] of [
      ["locations", () => listLocations(client), /^listLocations failed: /],
      ["v_location_stock", () => listLocationStock(client), /^listLocationStock failed: /],
    ] as const) {
      await expect(read()).resolves.toEqual([]);
      await query(`revoke select on public.${relation} from authenticated`);
      try {
        await expect(read()).rejects.toThrow(prefix);
      } finally {
        await query(`grant select on public.${relation} to authenticated`);
      }
    }
  });
});

// A stand-in for the client that answers each range read from `rows`, with a
// steady count, so a read that stops after its first page misses rows.
function pagedClient(rows: Record<string, unknown>[]): { client: TypedClient; calls: () => number } {
  let calls = 0;
  const reads = {
    select: () => reads,
    order: () => reads,
    range: async (from: number, to: number) => {
      calls++;
      return { data: rows.slice(from, to + 1), error: null, count: rows.length };
    },
  };
  return { client: { from: () => reads } as unknown as TypedClient, calls: () => calls };
}
