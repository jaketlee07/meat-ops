import { required } from "./sales";
import type { TypedClient } from "./supabase.js";
import { readAllPages } from "./trace";

// Typed reads for the "Today" page. Like receiving.ts, every read throws on
// error: none returns an empty list, a zero, or a missing row in place of a
// failure. A money figure with no row is 0 only after the read succeeded. Nothing
// here adds or multiplies a weight or an amount; the database computed each figure.

export interface TodayReceipt {
  id: string;
  lotNumber: string;
  productCode: string;
  productDescription: string;
  weightLbs: number;
  voided: boolean;
}

export interface TodayBatch {
  id: string;
  batchNumber: string;
  productCode: string;
  productDescription: string;
  finishedLbsOut: number;
  reversed: boolean;
}

export interface TodaySale {
  id: string;
  saleNumber: string;
  productCode: string;
  productDescription: string;
  customer: string | null;
  lbsSold: number;
  voided: boolean;
}

// An entry list with its exact count, for the heading "Receipts (2)".
export interface Counted<T> {
  entries: T[];
  total: number;
}

export interface StockValue {
  raw: number;
  finished: number;
  total: number;
}

export interface StockLine {
  productId: string;
  code: string;
  description: string;
  lbsOnHand: number;
}

function counted<T>(entries: T[], count: number | null, what: string): Counted<T> {
  if (count === null) throw new Error(`${what} failed: the database sent no count`);
  return { entries, total: count };
}

// The lots received on the date, last entered first, voided ones included.
export async function listTodayReceipts(client: TypedClient, today: string): Promise<Counted<TodayReceipt>> {
  const { data, error, count } = await client
    .from("lots")
    .select("id, lot_number, current_weight_lbs, voided_at, products(code, description)", { count: "exact" })
    .eq("received_date", today)
    .order("receipt_seq", { ascending: false });
  if (error) throw new Error(`listTodayReceipts failed: ${error.message}`);
  const entries = data.map((lot) => ({
    id: lot.id,
    lotNumber: lot.lot_number,
    productCode: lot.products.code,
    productDescription: lot.products.description,
    weightLbs: required(lot.current_weight_lbs, "listTodayReceipts"),
    voided: lot.voided_at !== null,
  }));
  return counted(entries, count, "listTodayReceipts");
}

// The batches produced on the date, last entered first, reversed ones included.
export async function listTodayBatches(client: TypedClient, today: string): Promise<Counted<TodayBatch>> {
  const { data, error, count } = await client
    .from("production_batches")
    .select("id, batch_number, finished_lbs_out, reversed_at, products(code, description)", { count: "exact" })
    .eq("production_date", today)
    .order("stock_seq", { ascending: false });
  if (error) throw new Error(`listTodayBatches failed: ${error.message}`);
  const entries = data.map((batch) => ({
    id: batch.id,
    batchNumber: batch.batch_number,
    productCode: batch.products.code,
    productDescription: batch.products.description,
    finishedLbsOut: batch.finished_lbs_out,
    reversed: batch.reversed_at !== null,
  }));
  return counted(entries, count, "listTodayBatches");
}

// The sales dated the date, last entered first, voided ones included.
export async function listTodaySales(client: TypedClient, today: string): Promise<Counted<TodaySale>> {
  const { data, error, count } = await client
    .from("v_sale_summary")
    .select("sale_id, sale_number, customer, finished_code, finished_product, lbs_sold, voided_at", { count: "exact" })
    .eq("sale_date", today)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`listTodaySales failed: ${error.message}`);
  const entries = data.map((sale) => ({
    id: required(sale.sale_id, "listTodaySales"),
    saleNumber: required(sale.sale_number, "listTodaySales"),
    productCode: required(sale.finished_code, "listTodaySales"),
    productDescription: required(sale.finished_product, "listTodaySales"),
    customer: sale.customer,
    lbsSold: required(sale.lbs_sold, "listTodaySales"),
    voided: sale.voided_at !== null,
  }));
  return counted(entries, count, "listTodaySales");
}

// The date's sales total, from the daily sales view. A date with no sale that is
// not voided has no row, which reads as 0 once the read has succeeded.
export async function getTodaySales(client: TypedClient, today: string): Promise<number> {
  const { data, error } = await client.from("v_daily_sales").select("sales_total").eq("sale_date", today).maybeSingle();
  if (error) throw new Error(`getTodaySales failed: ${error.message}`);
  return data ? required(data.sales_total, "getTodaySales") : 0;
}

// The stock value view's one row. With no lot and no finished good it has none,
// which reads as 0 once the read has succeeded.
export async function getStockValue(client: TypedClient): Promise<StockValue> {
  const { data, error } = await client
    .from("v_stock_value")
    .select("raw_value, finished_value, total_value")
    .maybeSingle();
  if (error) throw new Error(`getStockValue failed: ${error.message}`);
  if (!data) return { raw: 0, finished: 0, total: 0 };
  return {
    raw: required(data.raw_value, "getStockValue"),
    finished: required(data.finished_value, "getStockValue"),
    total: required(data.total_value, "getStockValue"),
  };
}

// Every active product, and every inactive one that still holds stock.
export async function listStockOnHand(client: TypedClient): Promise<StockLine[]> {
  const { data, error } = await client
    .from("v_stock_on_hand")
    .select("product_id, code, description, lbs_on_hand")
    .or("active.eq.true,lbs_on_hand.gt.0")
    .order("code");
  if (error) throw new Error(`listStockOnHand failed: ${error.message}`);
  return data.map((row) => ({
    productId: required(row.product_id, "listStockOnHand"),
    code: required(row.code, "listStockOnHand"),
    description: required(row.description, "listStockOnHand"),
    lbsOnHand: required(row.lbs_on_hand, "listStockOnHand"),
  }));
}

export interface StockLot {
  stockId: string;
  kind: "raw" | "finished";
  productId: string;
  code: string;
  description: string;
  number: string;
  vendor: string | null;
  stockDate: string;
  drawRank: number;
  lbsLeft: number;
  costPerLb: number;
  value: number;
  // The last recorded location, null for a line that has never moved.
  locationId: string | null;
  location: string | null;
}

const STOCK_LOT_COLUMNS =
  "stock_id, kind, product_id, code, description, number, vendor, stock_date, draw_rank, lbs_left, cost_per_lb, value, location_id, location";

function stockKind(kind: string | null): StockLot["kind"] {
  if (kind === "raw" || kind === "finished") return kind;
  throw new Error("listStockLots failed: the database sent a row of an unknown kind");
}

// Every lot and finished good that holds stock, by product code and then in the
// order the engine draws them. The view is read whole, page by page, so a list
// longer than one database read is never cut short. A finished good has no vendor.
export async function listStockLots(client: TypedClient): Promise<StockLot[]> {
  let rows;
  try {
    rows = await readAllPages(
      async (from, to) => {
        const { data, error, count } = await client
          .from("v_stock_lots")
          .select(STOCK_LOT_COLUMNS, { count: "exact" })
          .order("code")
          .order("draw_rank")
          .order("stock_id")
          .range(from, to);
        if (error) throw new Error(error.message);
        if (count === null) throw new Error("the database sent no count");
        return { rows: data, count };
      },
      (row) => row.stock_id,
      "stock lots",
    );
  } catch (error) {
    throw new Error(`listStockLots failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  return rows.map((row) => ({
    stockId: required(row.stock_id, "listStockLots"),
    kind: stockKind(row.kind),
    productId: required(row.product_id, "listStockLots"),
    code: required(row.code, "listStockLots"),
    description: required(row.description, "listStockLots"),
    number: required(row.number, "listStockLots"),
    vendor: row.vendor,
    stockDate: required(row.stock_date, "listStockLots"),
    drawRank: required(row.draw_rank, "listStockLots"),
    lbsLeft: required(row.lbs_left, "listStockLots"),
    costPerLb: required(row.cost_per_lb, "listStockLots"),
    value: required(row.value, "listStockLots"),
    locationId: row.location_id,
    location: row.location,
  }));
}

export interface Location {
  id: string;
  name: string;
}

// By name ignoring letter case, then by id.
function byName(a: Location, b: Location): number {
  const x = a.name.toLowerCase();
  const y = b.name.toLowerCase();
  if (x !== y) return x < y ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

// Every location, by name ignoring letter case and then by id. Read whole,
// page by page in id order, so a long list is never cut short.
export async function listLocations(client: TypedClient): Promise<Location[]> {
  let rows;
  try {
    rows = await readAllPages(
      async (from, to) => {
        const { data, error, count } = await client
          .from("locations")
          .select("id, name", { count: "exact" })
          .order("id")
          .range(from, to);
        if (error) throw new Error(error.message);
        if (count === null) throw new Error("the database sent no count");
        return { rows: data, count };
      },
      (row) => row.id,
      "locations",
    );
  } catch (error) {
    throw new Error(`listLocations failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  return rows.map((row) => ({ id: row.id, name: row.name })).sort(byName);
}

export interface LocationStock {
  productId: string;
  // Null for the product's lbs with no location.
  locationId: string | null;
  location: string | null;
  lbs: number;
}

// The lbs each product holds at each location, summed in the database. Read
// whole, page by page, by product and then location with no location first.
export async function listLocationStock(client: TypedClient): Promise<LocationStock[]> {
  let rows;
  try {
    rows = await readAllPages(
      async (from, to) => {
        const { data, error, count } = await client
          .from("v_location_stock")
          .select("product_id, location_id, location, lbs", { count: "exact" })
          .order("product_id")
          .order("location_id", { nullsFirst: true })
          .range(from, to);
        if (error) throw new Error(error.message);
        if (count === null) throw new Error("the database sent no count");
        return { rows: data, count };
      },
      (row) => `${row.product_id}/${row.location_id ?? ""}`,
      "location totals",
    );
  } catch (error) {
    throw new Error(`listLocationStock failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  return rows.map((row) => ({
    productId: required(row.product_id, "listLocationStock"),
    locationId: row.location_id,
    location: row.location,
    lbs: required(row.lbs, "listLocationStock"),
  }));
}
