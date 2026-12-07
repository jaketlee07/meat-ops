// Form rules for the Adjust dialog (lot-count-and-write-off AC-0021 to AC-0023,
// AC-0025). Pure: the browser runs them for instant messages and the action runs
// them again before the write, so the two never disagree.

import { decimalPlaces, NUMBER_TEXT } from "./number-text";

export interface AdjustmentFields {
  lbs: string;
  reason: string;
  note: string;
}

export type AdjustmentErrors = Partial<Record<keyof AdjustmentFields, string>>;

export type AdjustmentReason = "count" | "waste" | "spoilage" | "other";

// The reasons adjust_lot takes, in the order the dialog lists them.
export const ADJUSTMENT_REASONS: readonly { value: AdjustmentReason; label: string }[] = [
  { value: "count", label: "Count" },
  { value: "waste", label: "Waste" },
  { value: "spoilage", label: "Spoilage" },
  { value: "other", label: "Other" },
];

export const NOTE_LIMIT = 500;

export interface AdjustmentInput {
  newRemainingLbs: number;
  reason: AdjustmentReason;
  // Left out when the trimmed note is empty, so adjust_lot stores null.
  note?: string;
}

export type AdjustmentParse = { ok: true; value: AdjustmentInput } | { ok: false; errors: AdjustmentErrors };

export function lbsLeftError(text: string): string | null {
  if (!NUMBER_TEXT.test(text)) return "Enter the lbs left, like 480 or 32.5.";
  if (decimalPlaces(text) > 3) return "Use at most 3 decimal places for lbs left.";
  return null;
}

function isReason(reason: string): reason is AdjustmentReason {
  return ADJUSTMENT_REASONS.some((option) => option.value === reason);
}

export function reasonError(reason: string): string | null {
  return isReason(reason) ? null : "Choose a reason.";
}

// The note as typed, before trimming: the field's limit is what the owner sees.
export function noteError(note: string): string | null {
  return note.length > NOTE_LIMIT ? `Keep the note to ${NOTE_LIMIT} characters or fewer.` : null;
}

export function parseAdjustmentForm(fields: AdjustmentFields): AdjustmentParse {
  const errors: AdjustmentErrors = {};
  const lbs = lbsLeftError(fields.lbs);
  if (lbs) errors.lbs = lbs;
  const reason = reasonError(fields.reason);
  if (reason) errors.reason = reason;
  const note = noteError(fields.note);
  if (note) errors.note = note;
  if (Object.keys(errors).length > 0 || !isReason(fields.reason)) return { ok: false, errors };

  const trimmed = fields.note.trim();
  const value: AdjustmentInput = { newRemainingLbs: Number(fields.lbs), reason: fields.reason };
  if (trimmed !== "") value.note = trimmed;
  return { ok: true, value };
}
