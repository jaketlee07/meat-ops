"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { LABOR_RATE_UNKNOWN } from "../../lib/failures";
import { formatRatePerHour } from "../../lib/format";
import { parseLaborRate } from "../../lib/price-input";
import { LABEL } from "../form-parts";
import { saveLaborRate } from "./actions";
import type { LaborRateState } from "./save-labor-rate";

const NO_RATE = "No labor rate set. Batches saved with a crew use each product's per-lb fees until one is set.";

function rateSentence(rate: number | null): string {
  return rate === null ? NO_RATE : `${formatRatePerHour(rate)}. Batches saved with a crew are costed at this rate.`;
}

const ID = "labor-rate";
const CONTROL = "col-start-1 row-start-2 block w-full min-w-0 rounded-control border border-field-border bg-surface px-3 text-base text-ink tabular-nums";

type Message = { kind: "saved" | "refused"; text: string };

// The Labor rate section's sentence, field, and Save rate button (labor-cost-per-batch
// AC-0025 to AC-0028, AC-0039). `rate` is the stored rate, or null when none is set.
// The browser runs the rate rule first for an instant message; the action settles
// the caller and runs the rule again. A press while a save is pending sends nothing.
export function LaborRateForm({ rate }: { rate: number | null }) {
  const [shown, setShown] = useState(rate);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [pending, setPending] = useState(false);
  // Set at once on press, because state updates land a render later.
  const pendingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const savedRef = useRef<HTMLDivElement>(null);
  const refusedRef = useRef<HTMLDivElement>(null);

  // A render after a save brings the stored rate as the prop; the sentence follows it.
  const [seenRate, setSeenRate] = useState(rate);
  if (seenRate !== rate) {
    setSeenRate(rate);
    setShown(rate);
  }

  // Keyboard focus follows the message, as it does in a product's panel.
  useEffect(() => {
    if (!message) return;
    (message.kind === "saved" ? savedRef : refusedRef).current?.focus();
  }, [message]);

  function refuseField(fieldError: string) {
    setError(fieldError);
    setMessage(null);
    inputRef.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;
    const parsed = parseLaborRate(text);
    if (!parsed.ok) {
      refuseField(parsed.error);
      return;
    }
    const formData = new FormData();
    formData.set("rate", text);
    pendingRef.current = true;
    setPending(true);
    setError(null);
    setMessage(null);
    let state: LaborRateState;
    try {
      state = await saveLaborRate(formData);
    } catch {
      // A dropped connection or a server error: the rate may have been saved.
      state = { status: "refused", message: LABOR_RATE_UNKNOWN };
    }
    pendingRef.current = false;
    setPending(false);
    if (state.status === "saved") {
      setShown(state.ratePerHour);
      setText("");
      setMessage({ kind: "saved", text: state.message });
    } else if (state.status === "refused") {
      setMessage({ kind: "refused", text: state.message });
    } else if (state.status === "invalid") {
      refuseField(state.fieldError);
    }
  }

  const errorId = `${ID}-error`;
  return (
    <div className="max-w-md space-y-3">
      <p id="labor-rate-now" className="break-words text-base">
        {rateSentence(shown)}
      </p>
      <form onSubmit={submit} noValidate className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2">
        <label htmlFor={ID} className={`col-span-2 row-start-1 mb-1.5 ${LABEL}`}>
          Labor rate per hour
        </label>
        <input
          ref={inputRef}
          id={ID}
          name="rate"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className={CONTROL}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        <button
          type="submit"
          aria-disabled={pending ? true : undefined}
          className="col-start-2 row-start-2 rounded-control bg-primary px-3.5 text-base font-bold text-on-primary aria-disabled:bg-primary/60"
        >
          Save rate
        </button>
        {error && (
          <p id={errorId} role="alert" className="col-span-2 row-start-3 mt-1 break-words text-base font-medium text-error">
            {error}
          </p>
        )}
        {/* The status is in the page before it has text, so "Saving…" is announced. */}
        <p role="status" className="col-span-2 row-start-4 text-base text-ink-secondary">
          {pending ? "Saving…" : null}
        </p>
      </form>
      {/* Both regions are in the page before they have text, so each message is announced. They are live
          regions by aria-live rather than by role, so the list's own status and alert regions, which take focus
          the same way, stay the only ones of their role on the page. */}
      <div>
        <div
          id="labor-rate-saved"
          ref={savedRef}
          aria-live="polite"
          aria-atomic="true"
          tabIndex={-1}
          className="break-words text-base font-medium text-success"
        >
          {message?.kind === "saved" ? message.text : null}
        </div>
        <div
          id="labor-rate-refused"
          ref={refusedRef}
          aria-live="assertive"
          aria-atomic="true"
          tabIndex={-1}
          className="break-words text-base font-medium text-error"
        >
          {message?.kind === "refused" ? message.text : null}
        </div>
      </div>
    </div>
  );
}
