"use client";

import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from "react";
import {
  ADJUSTMENT_REASONS,
  parseAdjustmentForm,
  type AdjustmentErrors,
  type AdjustmentFields,
} from "../../lib/adjustment-input";
import { ADJUSTMENT_UNKNOWN } from "../../lib/failures";
import { formatWeight } from "../../lib/format";
import { BeforeAfter } from "../before-after";
import { LABEL } from "../form-parts";
import { stockView } from "../stock-view";
import type { AdjustmentDetails, AdjustmentState } from "./adjust-lot";
import { TotalsView } from "./result-panel";
import { priceChanges } from "./totals";

interface Props {
  lotNumber: string;
  // The lot's Remaining as the list shows it.
  remaining: string;
  // The adjust action with this receipt's lot id bound to it.
  adjustAction: (fields: AdjustmentFields) => Promise<AdjustmentState>;
}

// A message in state is an object, so the same text twice still moves focus again.
interface Message {
  text: string;
}
interface Invalid {
  errors: AdjustmentErrors;
}
type Adjusted = Extract<AdjustmentState, { status: "adjusted" }>;

const FIELD = "mt-1 block w-full rounded-control border border-field-border bg-surface px-3 text-base font-normal text-ink";
const ERROR = "mt-1 text-base font-medium text-error";
const WARNING = "After this, the receipt can be corrected but not voided.";

function reasonLabel(value: string): string {
  return ADJUSTMENT_REASONS.find((option) => option.value === value)?.label ?? value;
}

function Details({ details }: { details: AdjustmentDetails }) {
  const { before, after } = details;
  return (
    <>
      <p className="break-words">{`Reason: ${reasonLabel(after.reason)}`}</p>
      {after.note !== null && <p className="break-words">{`Note: ${after.note}`}</p>}
      <BeforeAfter
        title="Lot"
        rows={[
          { label: "Remaining", before: formatWeight(before.lot.remainingLbs), after: formatWeight(after.lot.remainingLbs) },
        ]}
      />
      <TotalsView
        totals={{
          stock: { before: stockView(before.stock), after: stockView(after.stock) },
          prices: priceChanges(before, after),
        }}
      />
    </>
  );
}

// The Adjust button of one non-void receipt, its dialog, the message a closing
// refusal leaves behind, and the "Lot adjusted" panel. It mirrors CorrectDialog:
// all of it stays in this receipt's list item, mounted for as long as the
// receipt is not void, so the list re-rendering after the write keeps the panel
// and the messages. The dialog is a native <dialog> opened with showModal(), so
// the browser traps focus, closes it on Escape, and returns focus to Adjust.
// Cancel is the first stop and takes focus when the dialog opens.
export function AdjustDialog({ lotNumber, remaining, adjustAction }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lbsRef = useRef<HTMLInputElement>(null);
  const firstReasonRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const refusalRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const warningId = useId();
  const remainingId = useId();
  const legendId = useId();
  const lbsErrorId = useId();
  const reasonErrorId = useId();
  const noteErrorId = useId();

  const [lbs, setLbs] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [invalid, setInvalid] = useState<Invalid | null>(null);
  const [refusal, setRefusal] = useState<Message | null>(null);
  const [adjusted, setAdjusted] = useState<Adjusted | null>(null);
  const [pending, startAdjust] = useTransition();
  // True from the send until the result is handled. `pending` clears a render
  // later than the result's own state changes, so it cannot tell a press in that
  // gap from a press while the save waits.
  const sentRef = useRef(false);

  const errors = invalid?.errors ?? {};

  // A closing refusal puts its message in the list, where it takes focus. An
  // adjustment puts its panel there and focus goes to its heading. A message
  // that keeps the dialog open sends focus to the first field with one.
  useEffect(() => {
    if (refusal) refusalRef.current?.focus();
  }, [refusal]);
  useEffect(() => {
    if (adjusted) headingRef.current?.focus();
  }, [adjusted]);
  useEffect(() => {
    if (!invalid) return;
    const { errors: found } = invalid;
    const first = found.lbs ? lbsRef : found.reason ? firstReasonRef : found.note ? noteRef : null;
    first?.current?.focus();
  }, [invalid]);

  // Every opening starts empty. While a save waits, the browser can have closed
  // the dialog (in Chromium a second Escape with nothing between closes it) and
  // the button is live again: showing the dialog again must keep the values that
  // were sent.
  function open() {
    if (sentRef.current) {
      if (!dialogRef.current?.open) dialogRef.current?.showModal();
      return;
    }
    setRefusal(null);
    setAdjusted(null);
    setLbs("");
    setReason("");
    setNote("");
    setInvalid(null);
    dialogRef.current?.showModal();
  }

  // Closing by Cancel, Escape, or the write all end here.
  function closed() {
    setInvalid(null);
  }

  // The field rules run here first for an instant message, and again in the
  // action, which cannot trust this check.
  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || sentRef.current) return;
    const fields = { lbs, reason, note };
    const checked = parseAdjustmentForm(fields);
    if (!checked.ok) {
      setInvalid({ errors: checked.errors });
      return;
    }
    setInvalid(null);
    sentRef.current = true;
    startAdjust(async () => {
      let result: AdjustmentState;
      try {
        result = await adjustAction(fields);
        sentRef.current = false;
      } catch {
        sentRef.current = false;
        // A dropped connection or a server error: the adjustment may have
        // happened. A rejected action reaches the error boundary, which would
        // unmount the list, so it is answered here like a refusal.
        result = { status: "refused", message: ADJUSTMENT_UNKNOWN };
      }
      if (result.status === "invalid") {
        // The browser can close the dialog on a second Escape while the save
        // waits. The message belongs in the dialog with the typed fields, so it
        // opens again; nothing here resets the fields.
        if (!dialogRef.current?.open) dialogRef.current?.showModal();
        setInvalid({ errors: result.errors });
        return;
      }
      dialogRef.current?.close();
      if (result.status === "refused") setRefusal({ text: result.message });
      else if (result.status === "adjusted") setAdjusted(result);
    });
  }

  function describe(message: string | undefined, id: string) {
    return message ? { "aria-invalid": true, "aria-describedby": id } : {};
  }

  return (
    <div className={`min-w-0 max-w-full ${adjusted || refusal ? "basis-full" : ""}`}>
      <button
        type="button"
        onClick={open}
        aria-label={`Adjust lot ${lotNumber}`}
        className="rounded-control border border-field-border bg-surface px-4 text-base font-medium text-ink"
      >
        Adjust
      </button>

      {/* The live region is in the page before it has text, so a refusal is announced. */}
      <div
        ref={refusalRef}
        role="alert"
        tabIndex={-1}
        className={refusal ? "mt-2 break-words text-base font-medium text-error" : undefined}
      >
        {refusal?.text}
      </div>

      {/* The panel is in a status region that is in the page before the adjustment fills it. */}
      <div role="status" aria-label={`Adjustment of lot ${lotNumber}`} className={adjusted ? "@container/result mt-2 space-y-4" : undefined}>
        {adjusted && (
          <>
            <h3 ref={headingRef} tabIndex={-1} className="text-xl font-semibold text-success">
              Lot adjusted
            </h3>
            <p className="break-words">{`Lot ${adjusted.lotNumber}`}</p>
            {adjusted.details ? (
              <Details details={adjusted.details} />
            ) : (
              <p>The new figures couldn&apos;t be loaded. Reload to see them.</p>
            )}
          </>
        )}
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={warningId}
        onClose={closed}
        onCancel={(event) => {
          // Escape must not hide an adjustment that is already on its way.
          if (pending) event.preventDefault();
        }}
        className="m-auto w-full max-w-md rounded-card border border-card-border bg-surface p-4 text-ink backdrop:bg-ink/50"
      >
        <form onSubmit={confirm} noValidate className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 id={titleId} className="text-xl font-semibold">
              {`Adjust lot ${lotNumber}`}
            </h2>
            <button
              type="button"
              aria-disabled={pending ? true : undefined}
              onClick={() => {
                if (!pending) dialogRef.current?.close();
              }}
              className="rounded-control border border-field-border bg-surface px-4 text-base font-medium text-ink aria-disabled:text-ink/60 aria-disabled:border-field-border/60"
            >
              Cancel
            </button>
          </div>

          <div>
            <label className={LABEL}>
              Lbs left now
              <input
                ref={lbsRef}
                name="lbs"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={lbs}
                onChange={(event) => setLbs(event.target.value)}
                className={FIELD}
                aria-invalid={errors.lbs ? true : undefined}
                aria-describedby={errors.lbs ? `${lbsErrorId} ${remainingId}` : remainingId}
              />
            </label>
            {errors.lbs && (
              <p id={lbsErrorId} className={ERROR}>
                {errors.lbs}
              </p>
            )}
            <p id={remainingId} className="mt-1 text-base">{`Remaining now: ${remaining}`}</p>
          </div>

          <fieldset
            role="radiogroup"
            aria-labelledby={legendId}
            className="min-w-0"
            {...describe(errors.reason, reasonErrorId)}
          >
            <legend id={legendId} className={LABEL}>
              Reason
            </legend>
            <div className="mt-1 flex flex-wrap gap-x-4">
              {ADJUSTMENT_REASONS.map((option, index) => (
                <label key={option.value} className="flex min-h-control items-center gap-2 text-base font-normal text-ink">
                  <input
                    ref={index === 0 ? firstReasonRef : undefined}
                    type="radio"
                    name="reason"
                    value={option.value}
                    checked={reason === option.value}
                    onChange={() => setReason(option.value)}
                    className="h-control w-control shrink-0"
                  />
                  {option.label}
                </label>
              ))}
            </div>
            {errors.reason && (
              <p id={reasonErrorId} className={ERROR}>
                {errors.reason}
              </p>
            )}
          </fieldset>

          <div>
            <label className={LABEL}>
              Note (optional)
              <textarea
                ref={noteRef}
                name="note"
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                className={`${FIELD} py-2`}
                {...describe(errors.note, noteErrorId)}
              />
            </label>
            {errors.note && (
              <p id={noteErrorId} className={ERROR}>
                {errors.note}
              </p>
            )}
          </div>

          <p role="status" className={pending ? "text-base" : undefined}>
            {pending ? "Saving…" : null}
          </p>

          <p id={warningId} className="break-words text-base">
            {WARNING}
          </p>

          <button
            type="submit"
            aria-disabled={pending ? true : undefined}
            className="w-full rounded-control bg-primary px-4 text-base font-medium text-on-primary aria-disabled:bg-primary/60"
          >
            Save adjustment
          </button>
        </form>
      </dialog>
    </div>
  );
}
