import { describe, expect, it } from "vitest";
import { lbsLeftError, noteError, parseAdjustmentForm, reasonError } from "../src/lib/adjustment-input.js";
import {
  ADJUSTMENT_SIGNED_OUT,
  ADJUSTMENT_UNKNOWN,
  adjustmentFailureMessage,
  adjustmentFieldError,
} from "../src/lib/failures.js";
import { RpcError } from "../src/lib/rpc.js";

// An engine refusal as the rpc layer raises it: wrapper prefix, then the engine's text.
const refused = (text: string, code = "P0001") => new RpcError(`adjustLot failed: adjust_lot: ${text}`, code);
const LOT_ID = "6f9619ff-8b86-4011-b42d-00c04fc964ff";

describe("AC-0021: the lbs left rule, first match wins", () => {
  it.each([
    ["", "Enter the lbs left, like 480 or 32.5."],
    ["   ", "Enter the lbs left, like 480 or 32.5."],
    ["abc", "Enter the lbs left, like 480 or 32.5."],
    ["-5", "Enter the lbs left, like 480 or 32.5."],
    ["1e3", "Enter the lbs left, like 480 or 32.5."],
    ["5 lbs", "Enter the lbs left, like 480 or 32.5."],
    ["1.2.3", "Enter the lbs left, like 480 or 32.5."],
    ["40.0001", "Use at most 3 decimal places for lbs left."],
    ["40", null],
    ["32.5", null],
    ["40.125", null],
    [".5", null],
    ["0", null],
    ["0.000", null],
  ])("%j gives %j", (text, message) => {
    expect(lbsLeftError(text)).toBe(message);
  });
});

describe("AC-0022: the reason rule", () => {
  it.each([
    ["", "Choose a reason."],
    ["Waste", "Choose a reason."],
    ["shrink", "Choose a reason."],
    ["count", null],
    ["waste", null],
    ["spoilage", null],
    ["other", null],
  ])("%j gives %j", (reason, message) => {
    expect(reasonError(reason)).toBe(message);
  });
});

describe("AC-0023: the note rule counts the note as typed", () => {
  it.each([
    ["a".repeat(500), null],
    ["a".repeat(501), "Keep the note to 500 characters or fewer."],
    [` ${"a".repeat(499)} `, "Keep the note to 500 characters or fewer."],
    ["", null],
  ])("a note of %#", (note, message) => {
    expect(noteError(note)).toBe(message);
  });
});

describe("AC-0021 to AC-0023, AC-0025: the form parses to the call's input", () => {
  it("valid fields give the number, the reason, and the trimmed note", () => {
    expect(parseAdjustmentForm({ lbs: "40", reason: "waste", note: "  trim bin \n" })).toEqual({
      ok: true,
      value: { newRemainingLbs: 40, reason: "waste", note: "trim bin" },
    });
  });

  it("a note that is empty once trimmed is left out of the input", () => {
    for (const note of ["", "   ", "\n\t"]) {
      const parsed = parseAdjustmentForm({ lbs: "0.000", reason: "count", note });
      expect(parsed).toEqual({ ok: true, value: { newRemainingLbs: 0, reason: "count" } });
      expect(parsed.ok && "note" in parsed.value).toBe(false);
    }
  });

  it("every broken field gives its own message", () => {
    expect(parseAdjustmentForm({ lbs: "", reason: "", note: "a".repeat(501) })).toEqual({
      ok: false,
      errors: {
        lbs: "Enter the lbs left, like 480 or 32.5.",
        reason: "Choose a reason.",
        note: "Keep the note to 500 characters or fewer.",
      },
    });
  });
});

describe("AC-0040: the range refusal reads as the message under the lbs field", () => {
  it.each(["60", "60.000"])("a limit of %s lbs", (limit) => {
    expect(adjustmentFieldError(refused(`invalid new remaining lbs 150, must be from 0 to ${limit}`))).toBe(
      "Lbs left must be from 0 to 60 lbs for this lot.",
    );
  });

  it("a limit with a fraction keeps it, formatted as Receiving formats a weight", () => {
    expect(adjustmentFieldError(refused("invalid new remaining lbs 9999.5, must be from 0 to 1234.500"))).toBe(
      "Lbs left must be from 0 to 1,234.5 lbs for this lot.",
    );
  });

  it("no other error is a field message", () => {
    expect(adjustmentFieldError(refused(`lot ${LOT_ID} is already void`))).toBeNull();
    expect(adjustmentFieldError(refused("invalid new remaining lbs 150, must be from 0 to 60", "42501"))).toBeNull();
    expect(adjustmentFieldError(new Error("getLotFigures failed: boom"))).toBeNull();
  });
});

describe("AC-0042, AC-0043, AC-0044, AC-0045: the refusal messages", () => {
  it("AC-0042: the void refusal", () => {
    expect(adjustmentFailureMessage(refused(`lot ${LOT_ID} is already void`), "write")).toBe(
      "The lot wasn't adjusted. This receipt is void. Reload to see the latest stock.",
    );
  });

  it("AC-0043: the ended-session text", () => {
    expect(ADJUSTMENT_SIGNED_OUT).toBe("You're signed out. Sign in again to adjust this lot.");
  });

  it("AC-0044: a write with no answer", () => {
    expect(adjustmentFailureMessage(new RpcError("adjustLot failed: TypeError: fetch failed", ""), "write")).toBe(
      ADJUSTMENT_UNKNOWN,
    );
    expect(ADJUSTMENT_UNKNOWN).toBe("The lot may not have been adjusted. Reload this page to see whether it was.");
    expect(adjustmentFailureMessage(new Error("the write returned no lot"), "write")).toBe(ADJUSTMENT_UNKNOWN);
  });

  it("AC-0045: a 42501 from the write", () => {
    expect(adjustmentFailureMessage(refused("not allowed (caller is not an operator)", "42501"), "write")).toBe(
      "The lot wasn't adjusted. This account isn't allowed to use Meat Ops.",
    );
  });

  it("AC-0045: a failure before the write, whatever its code", () => {
    for (const error of [new Error("getLotFigures failed: boom"), refused("x", "42501"), refused("x", "")]) {
      expect(adjustmentFailureMessage(error, "before-write")).toBe("The lot wasn't adjusted. Try again in a moment.");
    }
  });

  it("AC-0045: any other database refusal gives the database's reason", () => {
    expect(adjustmentFailureMessage(refused("canceling statement due to statement timeout", "57014"), "write")).toBe(
      "The lot wasn't adjusted. canceling statement due to statement timeout. Reload to see the latest stock.",
    );
  });
});
