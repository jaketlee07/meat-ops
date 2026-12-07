# Spec: lot-count-and-write-off

- **Status:** Implementing <!-- Draft | Approved | Implementing | Shipped | Archived -->
- **Owner:** jaketlee07
- **Plan:** [`plan.md`](plan.md)
- **Constrained by:** the Outcome Guardrail, Boundary, Non-goals, and De-risk limits in the intent [`docs/product/intents/lot-count-and-write-off.md`](../../product/intents/lot-count-and-write-off.md); the hard rules in [`AGENTS.md`](../../../AGENTS.md); [`SYSTEM-SPEC.md`](../../../SYSTEM-SPEC.md) §5 ("Adjust a lot", "Void a receipt", and "Correct a receipt") and §11; the `src/app/` row and the Access model in [`docs/architecture/overview.md`](../../architecture/overview.md)
- **Brief:** none
- **Discovery:** intent:lot-count-and-write-off
- **Depends on:** none
- **Contract:** none (one server action that only this app calls; no published interface)
- **Shape:** ui
- **Risk triggers:** security-boundary

> **Spec contract:** this document defines what "done" means. The implementing
> PR must match this spec, or update it. Verification must be derivable from it.
>
> **Not every section is contract.** `Agent Rules`, `Testing Strategy` and
> `Acceptance Criteria` define completion. `Durable Outputs` is also protected
> after approval: changing it needs an amendment (new-spec's
> `references/spec-and-plan-contract.md`, "What needs an amendment after
> approval"). `Outcome`, `What Changes`, `Follow-ons` and `Assumptions` are
> working material: an author corrects them in place as the work teaches,
> without an amendment and without a review round. A review finding against
> working material is advisory and cannot block.

The coordinating session (meat-ops-69) made this spec's product choices on the owner's delegation on 2026-12-06:
- the form asks for the lbs left now, with the lot's current Remaining shown under the field;
- every lot that is not void shows Adjust, emptied lots included;
- the result panel shows the lot, stock, and suggested price tables;
- the labels, the warning, and its place in the dialog's accessible description;
- the table look keeps every column width, with Adjust on the receipt's second line under Correct;
- the 500-character note, the range message under the lbs field, and a caller-first save logged as `adjustLot`.

On 2026-12-07 it confirmed the Remaining's place under the field, kept AC-0004 and AC-0061, accepted the four Defaulted assumptions below and rows about 50 px taller, and asked for AC-0064.

The owners the `Constrained by` line names state the rules this work follows. The sections below are this spec's own limits.

## Outcome

When the business owner counts a raw lot or throws lbs out, they record it on that lot from Receiving's Recent receipts: the lbs left now, a reason, and an optional note, after a warning that the receipt can then be corrected but not voided. Success is that the lot's Remaining, the product's lbs on hand and average cost, and its suggested prices show the database's new figures right after the save, while every figure, label, line, and Tab stop Receiving shows today stays, except Adjust's own.

## What Changes

- The adjustment field rules: a new rules module in `src/lib/`.
- A read of a lot's latest adjustment: `src/lib/receiving.ts`.
- The adjustment messages and the `adjustLot` log name: `src/lib/failures.ts`.
- The Adjust server action and its decision: `src/app/receiving/actions.ts` and a new decision module in `src/app/receiving/`.
- The Adjust button, its dialog, and the "Lot adjusted" panel: a new dialog component in `src/app/receiving/`, placed by `src/app/receiving/recent-receipts.tsx`.
- New suites for the rules, the decision, and the page: `test/` and `test/e2e/`, with new shared helpers in `test/e2e/receiving-page.ts`.
- The suites' global setup grants back the two reads the new tests withdraw: `test/global-setup.ts`.
- The Tab lists and control records that gain Adjust, in the four browser suites the Ask first rule names.
- Receiving's actions, layout, and rule lists, and the new suites: the `src/app/`, `src/lib/`, `test/`, and `test/e2e/` rows of `docs/architecture/overview.md`.

## Durable Outputs

This spec, its plan, and its verification ledger are kept under `docs/specs/lot-count-and-write-off/`. At closeout, the documents below, the code, and the tests hold every lasting fact, and the folder cools through `close-work`.

| Semantic role | Applicability | Destination | Owner | Expected evidence | Closeout condition |
| --- | --- | --- | --- | --- | --- |
| Current architecture: the screens | The overview's `src/app/` row describes each page's actions, its layout, and the rule lists each dialog joins. | `docs/architecture/overview.md`: the `src/app/` row | `work-loop` implementer | The row names Adjust on every receipt that is not void, under Correct in the table look with every column width kept (a third button does not fit the actions column, so the row wraps it) and after Correct in the card look; its dialog, with the lot's Remaining under "Lbs left now", the four reasons, the optional note, and the warning before "Save adjustment" as part of the dialog's accessible description; the range message under the lbs field; the "Lot adjusted" panel with its lot, stock, and suggested price tables, and its reason and note read back from the adjustment row; the `adjustLot` action among the `caller.ts` actions; and the Adjust dialog in the label-style, pending, and search-keeps-its-actions lists. | `close-work` reads the row whole against the code. |
| Current architecture: the data layer | The overview's `src/lib/` row lists each rules module, each read, and the failure texts. | `docs/architecture/overview.md`: the `src/lib/` row | `work-loop` implementer | The row names the adjustment rules with the 500-character note limit, the latest-adjustment read, the adjustment messages, and `adjustLot` among the logged actions. | `close-work` reads the row whole. |
| Current architecture: the test suites | The overview's `test/` and `test/e2e/` rows list each suite. | `docs/architecture/overview.md`: the `test/` and `test/e2e/` rows | `work-loop` implementer | The rows list this spec's new suites. | `close-work` reads both rows whole. |
| Decision record | The coordinating session's choices of 2026-12-06, listed above the Outcome. | The overview's `src/app/` and `src/lib/` rows | Owner | Those two rows' expected evidence above names each listed choice. | `close-work` confirms each listed choice appears in one of the two rows as current behavior. |
| Delivery coordination | The intent's Projection names one spec. | This spec's `Discovery` line | Lifecycle: `new-spec`, then `work-loop` | `navigate-intents` shows `spec:lot-count-and-write-off` under `intent:lot-count-and-write-off` with no delivery diagnostic. | `close-work` runs the navigator's record query for the intent. |
| Current product truth: the engine and the costing math | None. `adjust_lot`, its limits, and the average it moves are unchanged and already stated in `SYSTEM-SPEC.md` §5 and `docs/costing.md`. | None | None | None | None |
| User documentation | None. Meat Ops has no user guide. | None | None | None | None |
| Release history | None. The app has no version. | None | None | None | None |

## Agent Rules

### Always do

- Keep the figures, labels, lines, and Tab stops Receiving showed at base commit 8520bfb, except Adjust's own (the intent's Guardrail).
- Stop any app or test server you start by its own PID.

### Ask first

- Changing an existing file under `test/` beyond these. Each entry names its file, and an entry for a test also names the test's title (the words after the title's leading criterion labels) and the assertion, as of base commit 8520bfb (line numbers are only a guide, since other branches move them). The one allowed change in each listed assertion is to insert Adjust's stop (`"button Adjust"`, or in `list-search.spec.ts` the Adjust control record) right after each Correct, and on the two `.slice(-2)` lines to widen the slice so it still checks the same Correct stops. An extra change the owner approves joins this list by a spec amendment before AC-0058 is read.
  - `test/e2e/correct.spec.ts`:
    - "Correct on every receipt but a void one, beside Void or In use", its `checkPageState` list (lines 113 to 117);
    - "a corrected receipt shows its current values, what it was received as, and the reason", `[...FORM_AND_SEARCH, "button Correct", "button Correct"]` (line 156);
    - "the panel shows the figures before and after, the batches restated, and the prices", `.slice(-2)` equal to `["button Correct", "button Correct"]` (line 256);
    - "a weight-only correction, and a receipt no batch used, say No batch cost changed.", the same `.slice(-2)` assertion (line 284);
    - "a receipt voided after the list loaded closes the confirmation and says so in the list", `[...FORM_AND_SEARCH, "button Void", "button Correct"]` (line 558);
    - "a dropped connection says the receipt may not have been corrected", the same list (line 656).
  - `test/e2e/receiving.spec.ts`:
    - "a save shows the lot and its before and after", `[...FORM_AND_SEARCH, "button Void", "button Correct", "button Void", "button Correct"]` (line 392);
    - "the after-save state fits 320 px with over 100,000 lbs on hand", the same list (line 469);
    - "Void on untouched receipts, the reason on void ones, In use on the rest", its `checkPageState` list (lines 731 to 736);
    - "a lot production drew from after the list loaded is refused, and stays as it was", `[...FORM_AND_SEARCH, "button Void", "button Correct"]` (line 952);
    - "the list stays and says the receipt may not have been voided", the same list (line 978).
  - `test/e2e/look-pages.spec.ts`: "at ${width}x${height} a receipt reads as one row under a header line", its 1280 px `checkPageState` list (lines 696 to 707).
  - `test/e2e/receiving-page.ts`: AC-0059's added exports.
  - `test/global-setup.ts`: AC-0064's checks and grants for `lots` and `lot_adjustments`, inside the block that already grants back `receipt_corrections`, with a comment naming the AC-0049 and AC-0063 tests that withdraw them, and no other change.
  - `test/e2e/list-search.spec.ts`: "a receipt found by ${route} shows what it showed among the 10 latest, and its Correct and Void save as they do there, on the same address", `recorded.open.controls` (lines 1139 to 1142).
- A new route, a new column or column width in the Recent receipts table look, or any change to `adjustLot` in `src/lib/rpc.ts` or to the Void and Correct dialogs' own behavior.

### Never do

- Write a migration, or change `adjust_lot` (the intent's De-risk limits).
- Call `adjust_lot` by any path but `adjustLot` in `src/lib/rpc.ts`.
- Add a dependency to `package.json`, or a top-level directory.

## Testing Strategy

- **TDD on the pure rules in Vitest (AC-0021, AC-0022, AC-0023)**: each is a message or a value a rule returns for a typed input, with no database.
- **TDD on the decision in Vitest, with injected fakes (AC-0024, AC-0045, AC-0046, AC-0047, AC-0048)**: each is an order of calls, a refusal, or a log line the decision gives for a caller outcome, a field value, or a failed call, which only fakes can stage.
- **Manual QA exercised by the end-to-end (E2E) browser suite against the local stack (AC-0001, AC-0002, AC-0003, AC-0004, AC-0005, AC-0006, AC-0007, AC-0008, AC-0009, AC-0010, AC-0011, AC-0012, AC-0013, AC-0014, AC-0015, AC-0016, AC-0017, AC-0018, AC-0019, AC-0020, AC-0025, AC-0026, AC-0027, AC-0028, AC-0029, AC-0030, AC-0031, AC-0032, AC-0033, AC-0034, AC-0035, AC-0036, AC-0037, AC-0038, AC-0039, AC-0040, AC-0041, AC-0042, AC-0043, AC-0044, AC-0049, AC-0050, AC-0051, AC-0052, AC-0053, AC-0054, AC-0055, AC-0056, AC-0060, AC-0061, AC-0062, AC-0063)**: each is a control, a text, a figure, a focus, an order, a layout, a response, or a row the owner meets or the save leaves, read from the page's roles, text, and element boxes, from the responses the test captures, and from the rows the test seeded and reads back.
- **Goal-based check over the whole suite (AC-0057)**: the full suite passes, the golden costing suite included.
- **Manual QA by a read of the branch's test diff, recorded in the verification ledger (AC-0058, AC-0059)**: each is a property of the diff that no test observes.
- **Manual QA by a staged run and a read of the change, recorded in the verification ledger (AC-0064)**: a run that starts with both grants withdrawn shows the heal, and the change shows that a grant in place is left alone.

## Acceptance Criteria

The worked example: raw product RAW-TOM, which makes 502, has two untouched lots, A (100 lbs at $2.0000/lb) and B (100 lbs at $3.0000/lb), so On hand is 200 lbs and Average cost is $2.5000/lb. Writing B off to 40 lbs with the reason Waste leaves On hand 140 lbs and Average cost $2.2857/lb. Raw product RAW-CHK makes no finished product. A receipt is at rest when no message and no panel shows in it.

**Placement and look**

- [ ] **AC-0001.** Given Recent receipts with an untouched, an in-use, and a void receipt, each receipt that is not void shows a button with the text "Adjust" and the accessible name "Adjust lot <its lot number>", and the void receipt shows none.
- [ ] **AC-0002.** Tab reaches the stops Receiving had at base commit 8520bfb in the same order, with one "button Adjust" stop right after each "button Correct" stop and no other new stop.
- [ ] **AC-0003.** At 1280 px with the default text size (the table look), in a receipt at rest, Adjust sits under Correct: Adjust's top is at or below Correct's bottom, and their right edges are within 1 px.
- [ ] **AC-0004.** In the table look, in a receipt at rest, the middle of the Received date's line lies between Correct's top and bottom.
- [ ] **AC-0005.** At 390 px and at 1024 px with the default text size (the card look), in a receipt at rest, Adjust comes after Correct: either their tops are within 1 px and Adjust's left edge is at or right of Correct's right edge, or Adjust's top is at or below Correct's bottom.
- [ ] **AC-0006.** At each of these sizes, each Adjust box is at least 44 px tall and 44 px wide: 390, 1024, and 1280 px, each at a 16 px and a 20 px root text size, and 1280 px at a 32 px root text size (200%).
- [ ] **AC-0007.** At each size AC-0006 lists, each Adjust label stays inside its box: the button's scroll width and scroll height are at most 1 px over its client width and client height.
- [ ] **AC-0008.** At each size AC-0006 lists, each Adjust box lies inside its receipt's item and inside the Recent receipts section, on all four edges.
- [ ] **AC-0009.** Each Adjust has the same computed font size, font weight, text color, background color, border color, height, and left and right padding as the Correct button of the same receipt.

**The dialog**

- [ ] **AC-0010.** Pressing Adjust opens a modal dialog named "Adjust lot <lot number>" with Cancel focused.
- [ ] **AC-0011.** Tab in the dialog moves through Cancel, "Lbs left now", the "Reason" radio group, "Note (optional)", and "Save adjustment", in that order.
- [ ] **AC-0012.** When the dialog opens with no save waiting, "Lbs left now" is empty, no reason is chosen, and the note is empty.
- [ ] **AC-0013.** The text "Remaining now: <the lot's Remaining as the list shows it>", such as "Remaining now: 100 lbs", is visible under the "Lbs left now" field and above the "Reason" group.
- [ ] **AC-0014.** That text is part of the "Lbs left now" field's accessible description, with and without a message on the field.
- [ ] **AC-0015.** The "Reason" group is a radio group holding four radio buttons, named Count, Waste, Spoilage, and Other, in that order.
- [ ] **AC-0016.** Each radio button's own box is at least 44 px tall and 44 px wide.
- [ ] **AC-0017.** The "Lbs left now", "Reason", and "Note (optional)" labels each show at 14 px, weight 500, in the color `--color-ink-secondary` computes to.
- [ ] **AC-0018.** The dialog's accessible description includes "After this, the receipt can be corrected but not voided."
- [ ] **AC-0019.** With no message showing, that sentence is the last visible text before "Save adjustment" in the dialog, and its bottom is above the button's top.
- [ ] **AC-0020.** With no save waiting, Cancel and Escape each close the dialog, record nothing, and return focus to that receipt's Adjust.

**The rules**

- [ ] **AC-0021.** The lbs left rule returns, first match wins: "Enter the lbs left, like 480 or 32.5." for text that is blank or is not a plain decimal number (digits with at most one point, so "-5", "1e3", and "5 lbs" fail); "Use at most 3 decimal places for lbs left." for more than 3 decimals; and no message for any other text, "0" and "0.000" included.
- [ ] **AC-0022.** The reason rule returns "Choose a reason." for a missing reason or any value but count, waste, spoilage, or other, and no message for each of those four.
- [ ] **AC-0023.** The note rule returns "Keep the note to 500 characters or fewer." when the note as typed is longer than 500 characters (JavaScript string length), and no message at 500.
- [ ] **AC-0024.** Given a signed-in operator and fields that break the AC-0021, AC-0022, or AC-0023 rules, the decision returns those rules' messages and makes no write.
- [ ] **AC-0025.** A note with leading or trailing white space is recorded with that white space removed, and a note that is then empty is recorded as no note (`lot_adjustments.note` is null).
- [ ] **AC-0026.** Given a rule message, the dialog stays open and records nothing.
- [ ] **AC-0027.** Given a rule message, focus moves to the first field with a message, in the order lbs, reason (its first radio button), note.
- [ ] **AC-0028.** Each rule message shows under its field, linked by `aria-describedby`, with `aria-invalid="true"` on the field, or on the radio group for the reason.

**A save**

- [ ] **AC-0029.** Saving 40 on lot B with the reason Waste and the note "trim bin" writes one `lot_adjustments` row for lot B with old lbs 100, new lbs 40, reason `waste`, and note "trim bin", and no other `lot_adjustments` row.
- [ ] **AC-0030.** After that save, a status region named "Adjustment of lot <lot number>" shows the heading "Lot adjusted", and the heading has focus.
- [ ] **AC-0031.** Under the heading, the panel's lines read, in order, "Lot <lot number>", "Reason: Waste", and "Note: trim bin".
- [ ] **AC-0032.** After a save with no note, the panel shows no line starting "Note:".
- [ ] **AC-0033.** The panel's "Lot" table shows Remaining before 100 lbs and after 40 lbs, and its Stock table shows On hand before 200 lbs and after 140 lbs, and Average cost before $2.5000/lb and after $2.2857/lb.
- [ ] **AC-0034.** For a RAW-TOM lot, the panel's "Suggested price" table has one row, "502 Smoked Turkey Drums Tom", whose before and after equal 502's suggested price per lb in `v_product_pricing` read before and after the save, formatted as Receiving formats a price.
- [ ] **AC-0035.** For a RAW-CHK lot, the panel shows "No finished products are made from this raw product." and no "Suggested price" table.
- [ ] **AC-0036.** After the save, and after a reload, lot B's Remaining in Recent receipts reads 40 lbs, the "Stock and prices" card reads On hand 140 lbs, and lot B shows "In use" with no Void.
- [ ] **AC-0037.** A lot written off to 0 lbs still shows Adjust.
- [ ] **AC-0038.** A Count of 25 saved on that emptied lot leaves its Remaining at 25 lbs.
- [ ] **AC-0039.** A receipt that a search or "Show 10 more" lists shows Adjust, as the 10 latest do.

**Refusals**

- [ ] **AC-0040.** Saving lbs left above the lot's limit (its weight minus the lbs unreversed batches used, which the database gives) keeps the dialog open, records nothing, and shows "Lbs left must be from 0 to <limit> for this lot." under the lbs field, the limit formatted as Receiving formats a weight, such as "Lbs left must be from 0 to 60 lbs for this lot." for a 100 lb lot a batch drew 40 lbs from.
- [ ] **AC-0041.** On that refusal, focus moves to "Lbs left now", which carries `aria-invalid="true"` and the message in its `aria-describedby`.
- [ ] **AC-0042.** On a lot voided after the list loaded, a save closes the dialog, records nothing, and that receipt's alert, focused, reads "The lot wasn't adjusted. This receipt is void. Reload to see the latest stock."
- [ ] **AC-0043.** With the session ended after the list loaded, a save closes the dialog, records nothing, and that receipt's alert, focused, reads "You're signed out. Sign in again to adjust this lot."
- [ ] **AC-0044.** When the Adjust request is dropped before it reaches the server, the dialog closes, Recent receipts stays on the page with every receipt's controls, and that receipt's alert, focused, reads "The lot may not have been adjusted. Reload this page to see whether it was."
- [ ] **AC-0062.** A save the database refuses for a reason the page does not name (staged by holding the product's stock lock until the save times out) closes the dialog, records nothing, and shows AC-0045's text for any other database refusal, with the reason the database gave, in that receipt's alert, focused.
- [ ] **AC-0063.** Each message AC-0045 gives for a refused save shows, focused, in that receipt's alert, with the dialog closed. Beyond AC-0042, AC-0043, AC-0044, and AC-0062, the browser suite shows this for the not-operator text (the operator taken off `private.operators` after the page loads) and for the before-write text (`select` on `lots` revoked from `authenticated` after the page loads).
- [ ] **AC-0045.** The decision returns these messages: an ended session gives AC-0043's text; a signed-in account that is not an operator, or a 42501 refusal from the write, gives "The lot wasn't adjusted. This account isn't allowed to use Meat Ops."; a failure before the write (the caller check or a read throws, or the lot is not found) gives "The lot wasn't adjusted. Try again in a moment."; a write with no answer or no row gives AC-0044's text; the void refusal gives AC-0042's text; any other database refusal but the range refusal gives "The lot wasn't adjusted. <the database's reason>. Reload to see the latest stock."
- [ ] **AC-0046.** The decision settles the caller before any read or write: with an ended, non-operator, or failed caller, it makes no read and no write.
- [ ] **AC-0047.** The decision logs exactly one line for each of these, and nothing else: a failure before the write logs "adjustLot failed at before-write: <the error's message>"; a write that throws, returns no row, or is refused by the database (the range and void refusals included) logs "adjustLot failed at write: <the error's message>", with " (code <code>)" when the error has one; a read after the write that fails logs a line starting "adjustLot: reading the details after the write failed: ". An ended or non-operator caller, a rule message, and a success log nothing.
- [ ] **AC-0048.** No line the decision logs holds the note.
- [ ] **AC-0049.** When the write succeeds and the reads after it fail, the panel shows "Lot adjusted", "Lot <lot number>", and "The new figures couldn't be loaded. Reload to see them."
- [ ] **AC-0050.** A captured Adjust request replayed with no session, and replayed as a signed-in non-operator, writes no `lot_adjustments` row and leaves the lot's remaining lbs as they were, while the same request replayed as an operator writes one row.
- [ ] **AC-0051.** The no-session replay answers with AC-0043's text, and the non-operator replay answers with AC-0045's not-operator text.
- [ ] **AC-0052.** A hand-made Adjust request from a signed-in operator answers with a state, not an error, and writes no row, for each of: a note of 501 characters (AC-0023's message), a number in place of the lbs text (AC-0021's first message), no fields at all (AC-0021's first message and AC-0022's message), and a lot id that names no lot (AC-0045's before-write text).

**While a save waits**

- [ ] **AC-0053.** While a save waits, Cancel and "Save adjustment" carry `aria-disabled="true"` and no `disabled` attribute.
- [ ] **AC-0054.** While a save waits, a press of Cancel and the first press of Escape leave the dialog open. *Amended (decided by the coordinating session, meat-ops-69, on the owner's delegation, 2026-12-07): in Chromium, once the save has started, the dialog stays open after the first Escape, and a second Escape with nothing between closes it.*
- [ ] **AC-0055.** While a save waits, a second press of "Save adjustment" sends no second request.
- [ ] **AC-0056.** When the browser closes the dialog while a save waits (a second Escape in a row) and the save then returns the range refusal, the dialog opens again with the typed lbs, reason, and note, and AC-0040's message under the lbs field. *Amended (decided by the coordinating session, meat-ops-69, on the owner's delegation, 2026-12-07): in Chromium, once the save has started, the dialog stays open after the first Escape, and a second Escape with nothing between closes it.*

**Whole page and suite**

- [ ] **AC-0057.** The full suite (`npm test`, Vitest then the browser suite) passes, the golden costing suite included.
- [ ] **AC-0058.** The branch's diff to every existing file under `test/` changes only what the Ask first rule allows, each listed assertion only by that rule's one allowed change.
- [ ] **AC-0059.** The branch's diff to `test/e2e/receiving-page.ts` only adds new exports and changes no existing export.
- [ ] **AC-0064.** When a run starts with `select` on `lots` or on `lot_adjustments` withdrawn from `authenticated`, as a run killed inside AC-0049's or AC-0063's tests leaves it, the suites' global setup grants it back before any test runs, and it grants nothing when the grant is already in place, as it does for `receipt_corrections`.
- [ ] **AC-0060.** `checkPageState` finds no violation on `/receiving` with RAW-TOM chosen in each of these states: the dialog open, a rule message showing, the "Lot adjusted" panel showing, and a refusal showing in the list.
- [ ] **AC-0061.** With the "Lot adjusted" panel showing, at 390 px and at 1280 px with the default text size, each of the panel's tables ends inside its receipt's item, no cell's text runs past its cell, and no Before or After number splits across lines.

## Follow-ons

- jaketlee07: the follow-on intent `finished-lot-write-off`, not yet written, named in [`docs/product/intents/lot-count-and-write-off.md`](../../product/intents/lot-count-and-write-off.md) Non-goals: a write-off on a finished lot, which needs a new engine operation.

## Assumptions

- Defaulted: Product: no reason is chosen when the dialog opens. Default: AC-0012 and AC-0022, so a write-off is never recorded as a count by accident; if wrong: one reason starts chosen and those criteria change (settled by: the coordinating session, or the owner).
- Defaulted: Product: the field rule texts, the refusal texts, and the "Lot adjusted" panel's lines in AC-0021 to AC-0023, AC-0031, AC-0040, AC-0042 to AC-0045, and AC-0049. Default: as written there; if wrong: the strings and those criteria change (settled by: the coordinating session, or the owner).
- Defaulted: Product: a refusal the page does not name shows the database's reason word for word, to an operator only, as Void's and Correct's refusals do. No reachable refusal carries a lot id, since AC-0042 maps the void refusal and a lot that is not found fails the read before the write. Default: AC-0045's last case; if wrong: a fixed text replaces the database's reason there (settled by: the coordinating session, or the owner).
- Defaulted: Product: a count equal to the lot's Remaining is recorded like any other count, and it ends Void on an untouched receipt, as the warning says. Default: as `adjust_lot` takes it; if wrong: a rule refusing an unchanged figure joins AC-0021 (settled by: the coordinating session, or the owner).
- Product: how often the plant counts, and whether it counts one lot or a whole product at a time, are unknown until real use (the intent's Unresolved questions); the page records one lot at a time (settled by: the 30-day check in the intent's De-risk).
- Technical: experience-design pack not installed: design intent for this surface is ungrounded. The look of Receiving's Void and Correct stands in.
