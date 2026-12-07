// The adjust decision, apart from the "use server" wrapper so Vitest can import
// it: nothing here touches next/*, server-only, or src/app/_server.
import {
  parseAdjustmentForm,
  type AdjustmentErrors,
  type AdjustmentFields,
  type AdjustmentInput,
} from "../../lib/adjustment-input";
import {
  actionFailureLogLine,
  adjustmentFailureMessage,
  adjustmentFieldError,
  ADJUSTMENT_SIGNED_OUT,
  logMessage,
  NOT_ADJUSTED,
  NOT_ALLOWED,
  type FailureStage,
} from "../../lib/failures";
import type { FinishedPrice, LotFigures, ProductStock } from "../../lib/receiving";
import type { Lot } from "../../lib/rpc";
import type { CallerOutcome } from "../sales/save-sale";

// The figures the panel compares, each read from the database: the lot, its
// product's stock, and the suggested prices of the finished products made from it.
export interface AdjustmentSnapshot {
  lot: LotFigures;
  stock: ProductStock;
  prices: FinishedPrice[];
}

export interface AdjustmentAfter extends AdjustmentSnapshot {
  // The reason and note on the adjustment row the write made.
  reason: string;
  note: string | null;
}

export interface AdjustmentDetails {
  before: AdjustmentSnapshot;
  after: AdjustmentAfter;
}

export type AdjustmentState =
  | { status: "idle" }
  // A field rule or the database's range refusal; the dialog stays open and the errors say where.
  | { status: "invalid"; errors: AdjustmentErrors }
  // The caller or the database refused the adjustment; the message says why.
  | { status: "refused"; message: string }
  // Details are null only when the adjustment is written but the reads after it failed.
  | { status: "adjusted"; lotNumber: string; details: AdjustmentDetails | null };

export interface AdjustmentDeps<C> {
  caller: () => Promise<CallerOutcome<C>>;
  // Null when the lot is not found.
  readBefore: (client: C, lotId: string) => Promise<AdjustmentSnapshot | null>;
  write: (client: C, lotId: string, input: AdjustmentInput) => Promise<Lot>;
  readAfter: (client: C, lot: Lot) => Promise<AdjustmentAfter>;
}

function failed(error: unknown, stage: FailureStage): AdjustmentState {
  console.error(actionFailureLogLine("adjustLot", stage, error));
  return { status: "refused", message: adjustmentFailureMessage(error, stage) };
}

// Settles who is calling first, then the field rules, the reads before the
// write, the write, and the reads after it. A write that returned is an
// adjustment even if the reads after it fail.
export async function decideAdjustment<C>(
  lotId: string,
  fields: AdjustmentFields,
  deps: AdjustmentDeps<C>,
): Promise<AdjustmentState> {
  const caller = await deps.caller();
  if (caller.status === "ended") return { status: "refused", message: ADJUSTMENT_SIGNED_OUT };
  if (caller.status === "not-operator") return { status: "refused", message: `${NOT_ADJUSTED} ${NOT_ALLOWED}` };
  if (caller.status === "failed") return failed(caller.error, "before-write");
  const { client } = caller;

  const parsed = parseAdjustmentForm(fields);
  if (!parsed.ok) return { status: "invalid", errors: parsed.errors };

  let before: AdjustmentSnapshot;
  try {
    const read = await deps.readBefore(client, lotId);
    // A lot that is not there cannot be adjusted; it reads as a failed read before the write.
    if (!read) throw new Error("the lot was not found");
    before = read;
  } catch (error) {
    return failed(error, "before-write");
  }

  let lot: Lot;
  try {
    const written = await deps.write(client, lotId, parsed.value);
    // A write that resolves with no row is a write with no answer.
    if (!written) throw new Error("the write returned no lot");
    lot = written;
  } catch (error) {
    const lbs = adjustmentFieldError(error);
    if (lbs) {
      console.error(actionFailureLogLine("adjustLot", "write", error));
      return { status: "invalid", errors: { lbs } };
    }
    return failed(error, "write");
  }

  // The adjustment is written. If a read fails, say so rather than throw: an
  // error would read as "not adjusted" and invite a second adjustment.
  try {
    const after = await deps.readAfter(client, lot);
    return { status: "adjusted", lotNumber: lot.lot_number, details: { before, after } };
  } catch (error) {
    // The error's message only: the log must hold no row data, the note included.
    console.error(`adjustLot: reading the details after the write failed: ${logMessage(error)}`);
    return { status: "adjusted", lotNumber: lot.lot_number, details: null };
  }
}
