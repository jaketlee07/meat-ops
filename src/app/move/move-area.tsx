"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { CHOOSE_LOCATION, MOVE_UNKNOWN } from "../../lib/failures";
import type { Location } from "../../lib/home";
import { IconBox, LABEL, SELECT_BOX } from "../form-parts";
import { moveLot } from "./actions";
import type { MoveState } from "./move-lot";

// One line of "Stock by lot" that can move: a raw lot or a finished lot, and
// its last recorded location as the page loaded it.
export interface MoveTarget {
  kind: "raw" | "finished";
  stockId: string;
  number: string;
  locationId: string | null;
  location: string | null;
}

// "Lot 1002" or "Batch 2041", as the dialog's title and the status line name it.
const nameOf = (target: MoveTarget) => `${target.kind === "raw" ? "Lot" : "Batch"} ${target.number}`;

const OpenMove = createContext<((target: MoveTarget, opener: HTMLElement) => void) | null>(null);

const BUTTON = "rounded-control border border-field-border bg-surface px-4 text-base font-medium text-ink";
const ERROR = "mt-1 text-base font-medium text-error";

// A line's Move button. It opens the area's one dialog for its line.
export function MoveButton({ target }: { target: MoveTarget }) {
  const open = useContext(OpenMove);
  return (
    <button
      type="button"
      aria-label={`Move ${target.kind === "raw" ? "lot" : "batch"} ${target.number}`}
      onClick={(event) => open?.(target, event.currentTarget)}
      className={`${BUTTON} whitespace-nowrap`}
    >
      Move
    </button>
  );
}

// A status or a field error in state is an object, so the same text twice
// still moves focus again.
interface Status {
  text: string;
  moved: boolean;
}
interface FieldError {
  text: string;
}

// The section's Move area: the status line, which sits directly under the
// section's heading, the section's body with its Move buttons, and one dialog
// that every button opens for its own line. The dialog is a native <dialog>
// opened with showModal(), so the browser traps focus and closes it on Escape;
// Cancel is its first stop and takes focus when it opens. Cancel and Escape
// send focus back to the button that opened it. A move, a refusal, and a failed
// request all close the dialog, write the status line, and send focus there,
// because a moved lot can take its button with it when the section re-renders.
export function MoveArea({
  locations,
  headingId,
  children,
}: {
  locations: Location[];
  headingId: string;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const selectRef = useRef<HTMLSelectElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  // True when the dialog closes because a result arrived, so focus goes to the status line.
  const toStatusRef = useRef(false);
  // True from the send until the result is handled, and read by every guard.
  // Next.js runs the move in its own transition, which stays pending until
  // Today's refresh after it lands, well after the result. So the area keeps
  // no transition of its own: a dialog opened in that gap must not show
  // Saving or refuse Escape.
  const sentRef = useRef(false);
  const titleId = useId();
  const lastId = useId();
  const errorId = useId();

  // Each opening is a new object, so opening the same line twice shows the dialog again.
  const [opening, setOpening] = useState<{ target: MoveTarget } | null>(null);
  const [choice, setChoice] = useState("");
  const [fieldError, setFieldError] = useState<FieldError | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  // What the dialog shows while a move is on its way; it clears with the result.
  const [saving, setSaving] = useState(false);

  const target = opening?.target ?? null;
  const choices = target ? locations.filter((location) => location.id !== target.locationId) : [];

  // The dialog opens after its content is the new line's.
  useLayoutEffect(() => {
    if (opening && !dialogRef.current?.open) dialogRef.current?.showModal();
  }, [opening]);
  useEffect(() => {
    if (status) statusRef.current?.focus();
  }, [status]);
  useEffect(() => {
    if (fieldError) selectRef.current?.focus();
  }, [fieldError]);

  function open(next: MoveTarget, opener: HTMLElement) {
    // While a move waits, the browser can have closed the dialog (in Chromium a
    // second Escape with nothing between closes it): show it again as it was.
    if (sentRef.current) {
      if (!dialogRef.current?.open) dialogRef.current?.showModal();
      return;
    }
    openerRef.current = opener;
    setStatus(null);
    setChoice("");
    setFieldError(null);
    setOpening({ target: next });
  }

  // Closing by Cancel, Escape, or a result all end here. Today's refresh can
  // remove the button that opened the dialog while it is open (a moved lot
  // leaves "Needs a location"): focus then goes to that lot's other Move
  // button in the section, or else to the section's heading.
  function closed() {
    setFieldError(null);
    if (toStatusRef.current) {
      toStatusRef.current = false;
      return;
    }
    const opener = openerRef.current;
    if (opener?.isConnected) {
      opener.focus();
      return;
    }
    const label = opener?.getAttribute("aria-label");
    const same = label
      ? statusRef.current?.parentElement?.querySelector<HTMLElement>(`button[aria-label="${CSS.escape(label)}"]`)
      : null;
    (same ?? document.getElementById(headingId))?.focus();
  }

  function settle(result: MoveState, sent: MoveTarget, locationName: string) {
    if (result.status === "invalid") {
      if (!dialogRef.current?.open) dialogRef.current?.showModal();
      setFieldError({ text: result.fieldError });
      return;
    }
    if (result.status === "idle") return;
    // The browser may have closed the dialog while the move waited; closing a
    // closed dialog fires no close event, so the flag would outlive this result.
    if (dialogRef.current?.open) {
      toStatusRef.current = true;
      dialogRef.current.close();
    }
    setStatus(
      result.status === "moved"
        ? { text: `${nameOf(sent)} moved to ${locationName}.`, moved: true }
        : { text: result.message, moved: false },
    );
  }

  // The location rule runs here first for an instant message, and again in the
  // action, which cannot trust this check.
  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!target || sentRef.current) return;
    const chosen = choices.find((location) => location.id === choice);
    if (!chosen) {
      setFieldError({ text: CHOOSE_LOCATION });
      return;
    }
    setFieldError(null);
    sentRef.current = true;
    setSaving(true);
    const sent = target;
    void (async () => {
      let result: MoveState;
      try {
        result = await moveLot({ kind: sent.kind, stockId: sent.stockId, locationId: chosen.id });
      } catch {
        // A dropped connection or a server error: the move may have happened.
        result = { status: "refused", message: MOVE_UNKNOWN };
      }
      sentRef.current = false;
      setSaving(false);
      settle(result, sent, chosen.name);
    })();
  }

  return (
    <OpenMove.Provider value={open}>
      {/* In the page before it has text, so each message is announced; it takes focus as well. */}
      <div
        id="stock-by-lot-status"
        ref={statusRef}
        aria-live="polite"
        aria-atomic="true"
        tabIndex={-1}
        className={
          status ? `mb-2 break-words text-base font-medium ${status.moved ? "text-success" : "text-error"}` : undefined
        }
      >
        {status?.text}
      </div>

      {children}

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={lastId}
        onClose={closed}
        onCancel={(event) => {
          // Escape must not hide a move that is already on its way.
          if (sentRef.current) event.preventDefault();
        }}
        className="m-auto w-full max-w-md rounded-card border border-card-border bg-surface p-4 text-ink backdrop:bg-ink/50"
      >
        {target && (
          <form onSubmit={confirm} noValidate className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 id={titleId} className="min-w-0 break-words text-xl font-semibold">
                {`Move ${target.kind === "raw" ? "lot" : "batch"} ${target.number}`}
              </h2>
              <button
                type="button"
                aria-disabled={saving ? true : undefined}
                onClick={() => {
                  if (!sentRef.current) dialogRef.current?.close();
                }}
                className={`${BUTTON} aria-disabled:border-field-border/60 aria-disabled:text-ink/60`}
              >
                Cancel
              </button>
            </div>

            <p id={lastId} className="break-words text-base">
              {target.location === null ? "It has no location yet." : `Last recorded at ${target.location}.`}
            </p>

            {choices.length === 0 ? (
              <p className="text-base">No other location is set up.</p>
            ) : (
              <>
                <div>
                  <label htmlFor="move-location" className={LABEL}>
                    Location
                  </label>
                  <IconBox icon="chevron">
                    <select
                      ref={selectRef}
                      id="move-location"
                      name="location"
                      value={choice}
                      onChange={(event) => setChoice(event.target.value)}
                      className={SELECT_BOX}
                      aria-invalid={fieldError ? true : undefined}
                      aria-describedby={fieldError ? errorId : undefined}
                    >
                      <option value="">Choose a location</option>
                      {choices.map((location) => (
                        <option key={location.id} value={location.id}>
                          {location.name}
                        </option>
                      ))}
                    </select>
                  </IconBox>
                  {fieldError && (
                    <p id={errorId} className={ERROR}>
                      {fieldError.text}
                    </p>
                  )}
                </div>

                <p role="status" className={saving ? "text-base" : undefined}>
                  {saving ? "Saving…" : null}
                </p>

                <button
                  type="submit"
                  aria-disabled={saving ? true : undefined}
                  className="w-full rounded-control bg-primary px-4 text-base font-medium text-on-primary aria-disabled:bg-primary/60"
                >
                  Move
                </button>
              </>
            )}
          </form>
        )}
      </dialog>
    </OpenMove.Provider>
  );
}
