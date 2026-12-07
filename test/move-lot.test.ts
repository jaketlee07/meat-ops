import { afterEach, expect, it, vi } from "vitest";
import { decideMove, type MoveDeps, type MoveFields } from "../src/app/move/move-lot.js";
import { RpcError, type LotMove } from "../src/lib/rpc.js";

// The Move dialog's save step (docs/specs/lot-locations), driven with a fake
// caller and a fake write, as test/save-labor-rate.test.ts drives the rate save.

const operator = async () => ({ status: "operator" as const, client: null });

const FIELDS: MoveFields = { kind: "raw", stockId: "lot-b", locationId: "freezer" };

function written(fields: MoveFields): LotMove {
  return {
    id: "move-1",
    lot_id: fields.kind === "raw" ? fields.stockId : null,
    finished_goods_id: fields.kind === "finished" ? fields.stockId : null,
    from_location_id: null,
    to_location_id: fields.locationId,
    moved_by: "operator-id",
    moved_at: "2026-12-07T00:00:00Z",
    move_seq: 1,
  };
}

// A write that records each call it gets.
function recordingWrite(answer: (fields: MoveFields) => Promise<LotMove>) {
  const calls: MoveFields[] = [];
  const write: MoveDeps<null>["write"] = async (_client, fields) => {
    calls.push(fields);
    return answer(fields);
  };
  return { calls, write };
}

function silence() {
  return vi.spyOn(console, "error").mockImplementation(() => {});
}

afterEach(() => vi.restoreAllMocks());

// Each case's one server log line, or null when the step logs nothing.
it.each([
  ["an ended session", { status: "ended" } as const, "You're signed out. Sign in again to save this move.", null],
  [
    "a signed-in non-operator",
    { status: "not-operator" } as const,
    "The move wasn't saved. This account isn't allowed to use Meat Ops.",
    null,
  ],
  [
    "a caller check with no usable answer",
    { status: "failed", error: new Error("fetch failed") } as const,
    "The move wasn't saved. Try again in a moment.",
    "moveLot failed at before-write: fetch failed",
  ],
])("AC-0038: %s gets its own text, with or without a location chosen, and move_lot is not called", async (_who, outcome, message, logLine) => {
  for (const locationId of ["freezer", ""]) {
    const log = silence();
    const { calls, write } = recordingWrite(async (fields) => written(fields));
    expect(await decideMove({ ...FIELDS, locationId }, { caller: async () => outcome, write })).toEqual({
      status: "refused",
      message,
    });
    expect(calls).toEqual([]);
    expect(log.mock.calls.map((call) => call[0])).toEqual(logLine === null ? [] : [logLine]);
    vi.restoreAllMocks();
  }
});

it("AC-0035: an operator's move with no location chosen gets Choose a location., and move_lot is not called", async () => {
  const { calls, write } = recordingWrite(async (fields) => written(fields));
  expect(await decideMove({ ...FIELDS, locationId: "" }, { caller: operator, write })).toEqual({
    status: "invalid",
    fieldError: "Choose a location.",
  });
  expect(calls).toEqual([]);
});

it("AC-0036: an operator's move is written once and answers moved", async () => {
  const { calls, write } = recordingWrite(async (fields) => written(fields));
  expect(await decideMove(FIELDS, { caller: operator, write })).toEqual({ status: "moved" });
  expect(calls).toEqual([FIELDS]);
});

it("AC-0037: a refusal reads The move wasn't saved., the engine's text with a full stop, and the reload line", async () => {
  const log = silence();
  const { write } = recordingWrite(async () => {
    throw new RpcError("moveLot failed: move_lot: Lot L-1002 is already recorded at Freezer", "P0001");
  });
  expect(await decideMove(FIELDS, { caller: operator, write })).toEqual({
    status: "refused",
    message: "The move wasn't saved. Lot L-1002 is already recorded at Freezer. Reload to see the latest stock.",
  });
  expect(log.mock.calls.map((call) => call[0])).toEqual([
    "moveLot failed at write: moveLot failed: move_lot: Lot L-1002 is already recorded at Freezer (code P0001)",
  ]);
});

it("AC-0038: a not-allowed refusal from the write gets the non-operator text", async () => {
  silence();
  const { write } = recordingWrite(async () => {
    throw new RpcError("moveLot failed: move_lot: not allowed (caller is not an operator)", "42501");
  });
  expect(await decideMove(FIELDS, { caller: operator, write })).toEqual({
    status: "refused",
    message: "The move wasn't saved. This account isn't allowed to use Meat Ops.",
  });
});

it.each([
  ["throws with no code", async (): Promise<LotMove> => {
    throw new RpcError("moveLot failed: TypeError: fetch failed", "");
  }],
  ["throws a plain error", async (): Promise<LotMove> => {
    throw new Error("socket hang up");
  }],
  ["resolves with no row", async () => null as unknown as LotMove],
])("AC-0038: a write that %s reads as no answer: the move may have been saved", async (_how, answer) => {
  const log = silence();
  const { calls, write } = recordingWrite(answer);
  expect(await decideMove(FIELDS, { caller: operator, write })).toEqual({
    status: "refused",
    message: "The move may have been saved. Reload this page to check it.",
  });
  expect(calls).toHaveLength(1);
  expect(log).toHaveBeenCalledTimes(1);
  expect(String(log.mock.calls[0]?.[0])).toMatch(/^moveLot failed at write: /);
});
