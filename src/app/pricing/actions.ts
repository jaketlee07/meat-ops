"use server";

import { revalidatePath } from "next/cache";
import { changeFailureMessage, laborRateFailureMessage, logMessage } from "../../lib/failures";
import { setLaborRate, setListPrice, setTargetMargin } from "../../lib/rpc";
import type { TypedClient } from "../../lib/supabase";
import { checkCaller } from "../_server/caller";
import { readChangeFields } from "./form-fields";
import { decideChange, type CallerOutcome, type ChangeKind, type ChangeState } from "./save-change";
import { decideLaborRate, type LaborRateState } from "./save-labor-rate";

async function caller(): Promise<CallerOutcome<TypedClient>> {
  const outcome = await checkCaller();
  return outcome.status === "operator" ? { status: "operator", client: outcome.supabase } : outcome;
}

// A server action is a public POST endpoint, so every field is caller input; the
// form rule runs inside decideChange. Nothing here may reject: a rejected action
// would reach the error boundary and lose the form.
async function change(kind: ChangeKind, formData: FormData): Promise<ChangeState> {
  const { productId, value } = readChangeFields(formData);
  let state: ChangeState;
  try {
    state = await decideChange(
      { kind, productId, value },
      {
        caller,
        write: (client, { kind: writeKind, productId: id, value: parsed }) =>
          writeKind === "list-price"
            ? setListPrice(client, id, parsed as number)
            : setTargetMargin(client, id, parsed),
      },
    );
  } catch (error) {
    console.error(`${kind} change failed unexpectedly: ${logMessage(error)}`);
    return { status: "refused", message: changeFailureMessage(error, "before-write") };
  }
  // Only after a write that returned, so a failed change never re-renders the page.
  if (state.status === "saved") revalidatePath("/pricing");
  return state;
}

// Like saveBatch, each takes the form data and returns the state; the component calls it directly.
export async function saveTargetMargin(formData: FormData): Promise<ChangeState> {
  return change("target", formData);
}

export async function removeTargetMargin(formData: FormData): Promise<ChangeState> {
  return change("remove-target", formData);
}

export async function saveListPrice(formData: FormData): Promise<ChangeState> {
  return change("list-price", formData);
}

// The Labor rate section's save. The caller is checkCaller's own answer, and the
// session client it returns is the one the write uses; decideLaborRate settles
// the caller before it reads the rate text. Nothing here may reject.
export async function saveLaborRate(formData: FormData): Promise<LaborRateState> {
  const entry = formData.get("rate");
  const text = typeof entry === "string" ? entry : "";
  let state: LaborRateState;
  try {
    state = await decideLaborRate(text, { caller, write: (client, rate) => setLaborRate(client, rate) });
  } catch (error) {
    console.error(`saveLaborRate failed unexpectedly: ${logMessage(error)}`);
    return { status: "refused", message: laborRateFailureMessage(error, "before-write") };
  }
  // Only after a write that returned, so a refused rate never re-renders the page.
  if (state.status === "saved") revalidatePath("/pricing");
  return state;
}
