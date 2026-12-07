"use server";

import { revalidatePath } from "next/cache";
import { logMessage, moveFailureMessage } from "../../lib/failures";
import { moveLot as moveLotCall } from "../../lib/rpc";
import type { TypedClient } from "../../lib/supabase";
import { checkCaller } from "../_server/caller";
import type { CallerOutcome } from "../sales/save-sale";
import { decideMove, type MoveFields, type MoveState } from "./move-lot";

export type { MoveState } from "./move-lot";

async function caller(): Promise<CallerOutcome<TypedClient>> {
  const outcome = await checkCaller();
  return outcome.status === "operator" ? { status: "operator", client: outcome.supabase } : outcome;
}

// Moves one lot or finished lot to a location. The kind and the id are bound
// where the section renders and the location comes from the dialog; a request
// can carry any value for each, so all three are caller input, and move_lot
// checks each. Nothing here may reject: a rejected action reads as no answer.
export async function moveLot(fields: MoveFields): Promise<MoveState> {
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  let state: MoveState;
  try {
    state = await decideMove(
      { kind: text(fields?.kind), stockId: text(fields?.stockId), locationId: text(fields?.locationId) },
      { caller, write: (client, input) => moveLotCall(client, input) },
    );
  } catch (error) {
    console.error(`moveLot failed unexpectedly: ${logMessage(error)}`);
    return { status: "refused", message: moveFailureMessage(error, "before-write") };
  }
  // Only after a write that returned, so a refused move never re-renders the page.
  if (state.status === "moved") revalidatePath("/");
  return state;
}
