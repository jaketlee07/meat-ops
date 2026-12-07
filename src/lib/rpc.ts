import type { Database } from "./database.types.js";
import type { TypedClient } from "./supabase.js";

// Thin, typed wrappers over the eight costing RPCs. These do no math: they map
// friendly argument names to the SQL parameter names, call the function, and
// return the typed row. All cost and inventory logic lives in Postgres.

type Functions = Database["public"]["Functions"];

// What every wrapper throws: the message text callers have always seen, plus
// PostgREST's error code. An engine refusal carries a code (a SQLSTATE such as
// 42501 or P0001). A transport failure, an abort, or a timeout carries none, so
// its code is "" and src/lib/failures.ts reads that as "the engine did not answer".
export class RpcError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = "RpcError";
    this.code = code;
  }
}

// postgrest-js leaves the code off an error body it could not parse, so a missing code reads as "".
function rpcError(wrapper: string, error: { message: string; code?: string }): RpcError {
  return new RpcError(`${wrapper} failed: ${error.message}`, error.code ?? "");
}

export type Lot = Functions["receive_lot"]["Returns"];
export type ProductionBatch = Functions["produce_batch"]["Returns"];
export type Sale = Functions["record_sale"]["Returns"];

export interface ReceiveLotInput {
  productId: string;
  vendorId: string;
  weightLbs: number;
  unitCost: number;
  received?: string;
  lotNumber?: string;
  notes?: string;
  // The new lot's first location. Left out or null, it is not sent.
  locationId?: string | null;
}

// p_location_id is sent only with a location, so a call without one sends what
// it sent before lot-location-at-entry.
const locationArg = (locationId: string | null | undefined) =>
  locationId == null ? {} : { p_location_id: locationId };

export async function receiveLot(client: TypedClient, input: ReceiveLotInput): Promise<Lot> {
  const { data, error } = await client.rpc("receive_lot", {
    p_product_id: input.productId,
    p_vendor_id: input.vendorId,
    p_weight_lbs: input.weightLbs,
    p_unit_cost: input.unitCost,
    p_received: input.received,
    p_lot_number: input.lotNumber,
    p_notes: input.notes,
    ...locationArg(input.locationId),
  });
  if (error) throw rpcError("receiveLot", error);
  return data as Lot;
}

export interface ProduceBatchInput {
  finishedProductId: string;
  rawLbsIn: number;
  finishedLbsOut?: number;
  productionDate?: string;
  batchNumber?: string;
  notes?: string;
  // The crew that worked the batch; both or neither.
  crewSize?: number;
  crewHours?: number;
  // The finished lot's first location. Left out or null, it is not sent.
  locationId?: string | null;
}

export async function produceBatch(
  client: TypedClient,
  input: ProduceBatchInput,
): Promise<ProductionBatch> {
  const { data, error } = await client.rpc("produce_batch", {
    p_finished_product_id: input.finishedProductId,
    p_raw_lbs_in: input.rawLbsIn,
    p_finished_lbs_out: input.finishedLbsOut,
    p_production_date: input.productionDate,
    p_batch_number: input.batchNumber,
    p_notes: input.notes,
    p_crew_size: input.crewSize,
    p_crew_hours: input.crewHours,
    ...locationArg(input.locationId),
  });
  if (error) throw rpcError("produceBatch", error);
  return data as ProductionBatch;
}

export interface RecordSaleInput {
  finishedProductId: string;
  lbs: number;
  pricePerLb: number;
  customerId?: string;
  saleDate?: string;
  saleNumber?: string;
}

export async function recordSale(client: TypedClient, input: RecordSaleInput): Promise<Sale> {
  const { data, error } = await client.rpc("record_sale", {
    p_finished_product_id: input.finishedProductId,
    p_lbs: input.lbs,
    p_price_per_lb: input.pricePerLb,
    p_customer_id: input.customerId,
    p_sale_date: input.saleDate,
    p_sale_number: input.saleNumber,
  });
  if (error) throw rpcError("recordSale", error);
  return data as Sale;
}

export type VoidedSale = Functions["void_sale"]["Returns"];

export async function voidReceipt(client: TypedClient, lotId: string, reason: string): Promise<Lot> {
  const { data, error } = await client.rpc("void_receipt", { p_lot_id: lotId, p_reason: reason });
  if (error) throw rpcError("voidReceipt", error);
  return data as Lot;
}

export async function voidSale(
  client: TypedClient,
  saleId: string,
  reason: string,
): Promise<VoidedSale> {
  const { data, error } = await client.rpc("void_sale", { p_sale_id: saleId, p_reason: reason });
  if (error) throw rpcError("voidSale", error);
  return data as VoidedSale;
}

export interface CorrectReceiptInput {
  lotId: string;
  unitCost: number;
  weightLbs: number;
  reason: string;
}

export async function correctReceipt(client: TypedClient, input: CorrectReceiptInput): Promise<Lot> {
  const { data, error } = await client.rpc("correct_receipt", {
    p_lot_id: input.lotId,
    p_unit_cost: input.unitCost,
    p_weight_lbs: input.weightLbs,
    p_reason: input.reason,
  });
  if (error) throw rpcError("correctReceipt", error);
  return data as Lot;
}

export async function reverseBatch(client: TypedClient, batchId: string, reason: string): Promise<ProductionBatch> {
  const { data, error } = await client.rpc("reverse_batch", { p_batch_id: batchId, p_reason: reason });
  if (error) throw rpcError("reverseBatch", error);
  return data as ProductionBatch;
}

export interface AdjustLotInput {
  lotId: string;
  newRemainingLbs: number;
  reason: "count" | "waste" | "spoilage" | "other";
  note?: string;
}

export async function adjustLot(client: TypedClient, input: AdjustLotInput): Promise<Lot> {
  const { data, error } = await client.rpc("adjust_lot", {
    p_lot_id: input.lotId,
    p_new_remaining_lbs: input.newRemainingLbs,
    p_reason: input.reason,
    p_note: input.note,
  });
  if (error) throw rpcError("adjustLot", error);
  return data as Lot;
}

export type LotMove = Functions["move_lot"]["Returns"];

export interface MoveLotInput {
  // "raw" for a lots id, "finished" for a finished_goods id; the engine refuses any other.
  kind: string;
  stockId: string;
  locationId: string;
}

export async function moveLot(client: TypedClient, input: MoveLotInput): Promise<LotMove> {
  const { data, error } = await client.rpc("move_lot", {
    p_kind: input.kind,
    p_stock_id: input.stockId,
    p_location_id: input.locationId,
  });
  if (error) throw rpcError("moveLot", error);
  return data as LotMove;
}

// True for an operator, false for a signed-in user who is not on the allowlist.
// Any other failure (network, expired session) throws, so it is never read as "not allowed".
export async function isOperator(client: TypedClient): Promise<boolean> {
  const { error } = await client.rpc("check_operator");
  if (!error) return true;
  if (error.code === "42501") return false;
  throw rpcError("isOperator", error);
}

export type Product = Functions["set_list_price"]["Returns"];

// A null target removes the target. The database stores the percent divided by 100.
export async function setTargetMargin(
  client: TypedClient,
  productId: string,
  targetPercent: number | null,
): Promise<Product> {
  const { data, error } = await client.rpc("set_target_margin", {
    p_product_id: productId,
    // The function takes null to remove the target; the generated type omits null.
    p_target_percent: targetPercent as number,
  });
  if (error) throw rpcError("setTargetMargin", error);
  return data as Product;
}

export async function setListPrice(
  client: TypedClient,
  productId: string,
  pricePerLb: number,
): Promise<Product> {
  const { data, error } = await client.rpc("set_list_price", {
    p_product_id: productId,
    p_price_per_lb: pricePerLb,
  });
  if (error) throw rpcError("setListPrice", error);
  return data as Product;
}

export type LaborRate = Functions["set_labor_rate"]["Returns"];

export async function setLaborRate(client: TypedClient, ratePerHour: number): Promise<LaborRate> {
  const { data, error } = await client.rpc("set_labor_rate", { p_rate: ratePerHour });
  if (error) throw rpcError("setLaborRate", error);
  return data as LaborRate;
}

export type Alert = Functions["dismiss_alert"]["Returns"];

// What refreshAlerts throws when the watch answers with no row; the watch's log
// line tells it from a transport failure by this text.
export const NO_COUNTS_MESSAGE = "refreshAlerts failed: the watch returned no counts";

// One watch (alerts spec): the five rules for the app's today. Returns the
// open and urgent counts it leaves.
export async function refreshAlerts(
  client: TypedClient,
  today: string,
): Promise<{ open: number; urgent: number }> {
  const { data, error } = await client.rpc("refresh_alerts", { p_today: today });
  if (error) throw rpcError("refreshAlerts", error);
  const row = data?.[0];
  if (!row) throw new RpcError(NO_COUNTS_MESSAGE, "");
  return { open: row.open_count, urgent: row.urgent_count };
}

export async function dismissAlert(client: TypedClient, alertId: string): Promise<Alert> {
  const { data, error } = await client.rpc("dismiss_alert", { p_alert_id: alertId });
  if (error) throw rpcError("dismissAlert", error);
  return data as Alert;
}

// Sets the list price of the alert's product through set_list_price and marks
// the alert actioned. Returns the product row.
export async function applyAlertPrice(client: TypedClient, alertId: string, pricePerLb: number): Promise<Product> {
  const { data, error } = await client.rpc("apply_alert_price", { p_alert_id: alertId, p_price_per_lb: pricePerLb });
  if (error) throw rpcError("applyAlertPrice", error);
  return data as Product;
}

export type DigestClaimResult = "none" | "written" | "busy" | "claimed" | "failed" | "stale";

export interface DigestClaim {
  result: DigestClaimResult;
  paragraphs: string[] | null;
  failureKind: string | null;
}

const CLAIM_RESULTS: readonly string[] = ["none", "written", "busy", "claimed", "failed", "stale"];

// The AC-0065 result for a date and the kind of send. Only "claimed" changes the day's row.
export async function startDigest(client: TypedClient, date: string, automatic: boolean): Promise<DigestClaim> {
  const { data, error } = await client.rpc("start_digest", { p_date: date, p_automatic: automatic });
  if (error) throw rpcError("startDigest", error);
  const row = data?.[0];
  if (!row || !CLAIM_RESULTS.includes(row.result)) throw new RpcError("startDigest failed: no result", "");
  return {
    result: row.result as DigestClaimResult,
    paragraphs: row.paragraphs ?? null,
    failureKind: row.failure_kind ?? null,
  };
}

// Finishes a writing day with its paragraphs or with a failure kind, never both.
export async function finishDigest(
  client: TypedClient,
  date: string,
  outcome: { paragraphs: string[] } | { failureKind: string },
): Promise<Functions["finish_digest"]["Returns"]> {
  const { data, error } = await client.rpc("finish_digest", {
    p_date: date,
    // The function takes exactly one of the two and null for the other; the generated types omit null.
    p_paragraphs: ("paragraphs" in outcome ? outcome.paragraphs : null) as string[],
    p_failure_kind: ("failureKind" in outcome ? outcome.failureKind : null) as string,
  });
  if (error) throw rpcError("finishDigest", error);
  return data as Functions["finish_digest"]["Returns"];
}

export type ImportDraft = Functions["create_import_draft"]["Returns"];

// One drafted line as create_import_draft takes it. Weight and cost stay text:
// the function casts them to numeric, so no JavaScript number carries either.
export interface NewDraftLine {
  words: string;
  productId: string | null;
  vendorId: string | null;
  weightLbs: string | null;
  unitCost: string | null;
  receivedDate: string | null;
  unsure: readonly string[];
}

export type NewDraft = {
  capturedOn: string;
  model: string;
  lines: readonly NewDraftLine[];
} & (
  | { source: "text"; text: string }
  // The photo goes to the engine as the bytes the model was shown, in hex.
  | { source: "photo"; image: Uint8Array; imageType: string }
);

// Only the new draft's id comes back: the full row would carry the photo again.
export async function createImportDraft(client: TypedClient, input: NewDraft): Promise<Pick<ImportDraft, "id">> {
  const { data, error } = await client.rpc("create_import_draft", {
    p_source: input.source,
    p_captured_on: input.capturedOn,
    p_model: input.model,
    p_lines: input.lines.map((line) => ({
      words: line.words,
      product_id: line.productId,
      vendor_id: line.vendorId,
      weight_lbs: line.weightLbs,
      unit_cost: line.unitCost,
      received_date: line.receivedDate,
      unsure: [...line.unsure],
    })),
    p_capture_text: input.source === "text" ? input.text : undefined,
    p_capture_image: input.source === "photo" ? `\\x${Buffer.from(input.image).toString("hex")}` : undefined,
    p_capture_image_type: input.source === "photo" ? input.imageType : undefined,
  }).select("id");
  if (error) throw rpcError("createImportDraft", error);
  return data as Pick<ImportDraft, "id">;
}

// One ticked line as confirm_import_draft takes it. Weight and cost go as the
// text the owner typed; the function casts them to numeric.
export interface ConfirmLine {
  lineId: string;
  productId: string;
  vendorId: string;
  weightLbs: string;
  unitCost: string;
  receivedDate: string;
}

// The new lots, in line order. One location, when given, goes to every lot.
export async function confirmImportDraft(
  client: TypedClient,
  draftId: string,
  lines: readonly ConfirmLine[],
  locationId: string | null = null,
): Promise<Lot[]> {
  const { data, error } = await client.rpc("confirm_import_draft", {
    p_draft_id: draftId,
    p_lines: lines.map((line) => ({
      line_id: line.lineId,
      product_id: line.productId,
      vendor_id: line.vendorId,
      weight_lbs: line.weightLbs,
      unit_cost: line.unitCost,
      received_date: line.receivedDate,
    })),
    ...locationArg(locationId),
  });
  if (error) throw rpcError("confirmImportDraft", error);
  return data as Lot[];
}

// Only the id comes back: the full row carries the photo column.
export async function discardImportDraft(client: TypedClient, draftId: string): Promise<Pick<ImportDraft, "id">> {
  const { data, error } = await client.rpc("discard_import_draft", { p_draft_id: draftId }).select("id");
  if (error) throw rpcError("discardImportDraft", error);
  return data as Pick<ImportDraft, "id">;
}
