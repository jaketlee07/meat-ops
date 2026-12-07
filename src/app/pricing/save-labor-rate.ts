// The labor-rate action's decision, apart from the "use server" wrapper so Vitest
// can import it: nothing here touches next/*, server-only, or src/app/_server.
import {
  actionFailureLogLine,
  LABOR_RATE_SIGNED_OUT,
  laborRateFailureMessage,
  NOT_ALLOWED,
  NOT_SAVED_LABOR_RATE,
  type FailureStage,
} from "../../lib/failures";
import { parseLaborRate } from "../../lib/price-input";
import type { LaborRate } from "../../lib/rpc";
import type { CallerOutcome } from "./save-change";

export const LABOR_RATE_SAVED = "Labor rate saved.";

export type LaborRateState =
  | { status: "idle" }
  // The rate rule refused the text; nothing reached the database. The message is the rule's.
  | { status: "invalid"; fieldError: string }
  // The caller or the database refused the rate; the message says why.
  | { status: "refused"; message: string }
  // The write returned. `ratePerHour` is the stored rate.
  | { status: "saved"; message: string; ratePerHour: number };

export interface LaborRateDeps<C> {
  caller: () => Promise<CallerOutcome<C>>;
  write: (client: C, ratePerHour: number) => Promise<LaborRate>;
}

function failed(stage: FailureStage, error: unknown): LaborRateState {
  console.error(actionFailureLogLine("saveLaborRate", stage, error));
  return { status: "refused", message: laborRateFailureMessage(error, stage) };
}

// Settles who is calling first (AC-0035), then the rate rule (AC-0027), then the write.
export async function decideLaborRate<C>(text: string, deps: LaborRateDeps<C>): Promise<LaborRateState> {
  const caller = await deps.caller();
  if (caller.status === "ended") return { status: "refused", message: LABOR_RATE_SIGNED_OUT };
  if (caller.status === "not-operator") {
    return { status: "refused", message: `${NOT_SAVED_LABOR_RATE} ${NOT_ALLOWED}` };
  }
  if (caller.status === "failed") return failed("before-write", caller.error);

  const parsed = parseLaborRate(text);
  if (!parsed.ok) return { status: "invalid", fieldError: parsed.error };

  try {
    const row = await deps.write(caller.client, parsed.value);
    // A write that resolves with no row is a write with no answer.
    if (!row) throw new Error("the write returned no rate");
    return { status: "saved", message: LABOR_RATE_SAVED, ratePerHour: row.rate_per_hour };
  } catch (error) {
    return failed("write", error);
  }
}
