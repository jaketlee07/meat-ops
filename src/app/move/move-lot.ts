// The move action's decision, apart from the "use server" wrapper so Vitest can
// import it: nothing here touches next/*, server-only, or src/app/_server.
import {
  actionFailureLogLine,
  CHOOSE_LOCATION,
  MOVE_SIGNED_OUT,
  moveFailureMessage,
  NOT_ALLOWED,
  NOT_MOVED,
  type FailureStage,
} from "../../lib/failures";
import type { LotMove, MoveLotInput } from "../../lib/rpc";
import type { CallerOutcome } from "../sales/save-sale";

// What the dialog sends: the kind ("raw" or "finished"), the lot's or finished
// lot's id, and the chosen location's id, empty when none is chosen.
export type MoveFields = MoveLotInput;

export type MoveState =
  | { status: "idle" }
  // No location was chosen; nothing reached the database.
  | { status: "invalid"; fieldError: string }
  // The caller or the database refused the move, or the write got no answer; the message says which.
  | { status: "refused"; message: string }
  // The write returned.
  | { status: "moved" };

export interface MoveDeps<C> {
  caller: () => Promise<CallerOutcome<C>>;
  write: (client: C, fields: MoveFields) => Promise<LotMove>;
}

function failed(stage: FailureStage, error: unknown): MoveState {
  console.error(actionFailureLogLine("moveLot", stage, error));
  return { status: "refused", message: moveFailureMessage(error, stage) };
}

// Settles who is calling first (AC-0038), then the location rule (AC-0035),
// then the write. The engine checks the kind, the lot, and the location itself.
export async function decideMove<C>(fields: MoveFields, deps: MoveDeps<C>): Promise<MoveState> {
  const caller = await deps.caller();
  if (caller.status === "ended") return { status: "refused", message: MOVE_SIGNED_OUT };
  if (caller.status === "not-operator") return { status: "refused", message: `${NOT_MOVED} ${NOT_ALLOWED}` };
  if (caller.status === "failed") return failed("before-write", caller.error);

  if (fields.locationId.trim() === "") return { status: "invalid", fieldError: CHOOSE_LOCATION };

  try {
    const row = await deps.write(caller.client, fields);
    // A write that resolves with no row is a write with no answer.
    if (!row) throw new Error("the write returned no move");
    return { status: "moved" };
  } catch (error) {
    return failed("write", error);
  }
}
