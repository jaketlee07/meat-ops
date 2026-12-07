# Plan: lot-count-and-write-off

- **Spec:** [`spec.md`](spec.md)
- **Status:** Done <!-- Drafting | Approved | Executing | Done -->
- **Repository anchors:** the `src/app/` row and the Access model in `docs/architecture/overview.md`. Analogous production work: Receiving's Correct action, made of `src/app/receiving/correct-dialog.tsx` (the dialog and the "Receipt corrected" panel), `src/app/receiving/correct-receipt.ts` (the decision, with its calls passed in), `correctReceipt` in `src/app/receiving/actions.ts` (the server action), `src/lib/correction-input.ts` (the field rules), and the correction texts in `src/lib/failures.ts`; and `Status` in `src/app/receiving/recent-receipts.tsx`, which places Void and Correct. Their tests: `test/correction-rules.test.ts`, `test/save-correction.test.ts`, `test/e2e/correct.spec.ts`, `test/e2e/receiving-page.ts`, and the Recent receipts checks in `test/e2e/look-polish-tables.spec.ts` and `test/e2e/look-pages.spec.ts`. The draft-review checkbox in `src/app/invoices/draft-review.tsx` is the precedent for sizing a native input to the control size. Named uncertainty: the Reason group is the first radio group in `src/app`, so how axe and `checkPageState` score it is found in T3.

> **Plan contract:** this is the implementation strategy. After approval, a
> change needs an **amendment** only when it touches the spec's protected
> sections (contract, scope and non-goals, durable outputs, agent rules, testing
> strategy, acceptance criteria, accepted risk) or its `Terminal Intent`. A change
> to tasks, tests, stubs, design, or approach needs none: the controller makes it
> as an in-envelope working-plan change while no execution attempt is open.
> Execution observations belong in `docs/specs/lot-count-and-write-off/notes/verification-ledger.md`.
>
> **Not every field is contract.** `Touches`, `Tests` and `Done when` are what a
> completion gate reads. `Design`, `Approach`, `Grounding` and `Risks` are working
> material the controller corrects in place while no attempt is open.

## Approach

The pure parts come first: the field rules and every message, with Vitest tests and no database. The decision, the latest-adjustment read, and the server action follow, tested with fakes for the caller and each call. The page changes next, because adding Adjust moves the Tab lists that four existing browser suites pin: the dialog, the panel, and the button land in one task together with exactly the allowed edits to those suites. The layout and look checks, the durable docs, and the recorded runs close the work. The riskiest part is the table look: Adjust must wrap under Correct without moving any column, and the receipt's message row must still take its own line when Adjust's alert or panel has text.

## Constraints

- The hard rules in `AGENTS.md`, and `SYSTEM-SPEC.md` §11.
- The `src/app/` row of `docs/architecture/overview.md`: its pending-request rule, its one label style, and its rule that a receipt a search or "Show 10 more" lists keeps its actions.
- The server action is caller input end to end: the bound lot id and every field reach it as values a hand-made request may set, so it reads each as text and never throws (a rejected action unmounts the list).
- Every install is `npm ci --ignore-scripts`. Before any reset or test run, run the folder check in `AGENTS.md`, and use the test command it gives for the folder's stack.
- The build starts only when the coordinating session assigns it a folder and a stack, on a branch cut from `origin/main` at or after 8520bfb, never from a docs branch.
- Tailwind v4 scans the docs, so this plan and the spec name no utility class.

## Construction tests

Most construction tests live under each task's `Tests:`.

**Integration tests:** the four existing browser suites the spec's Ask first rule lists keep passing with only their allowed edits, so Void, Correct, the search, and the page's other stops are unchanged around Adjust.

**Manual verification:** AC-0064's staged run and diff read, in T3, and the diff reads for AC-0058 and AC-0059, in T6.

## Durable-output map

| Durable output | Tasks | Implementation evidence | Closeout evidence |
| --- | --- | --- | --- |
| Overview `src/app/` row | T5 | The row as the spec's screens row gives it | `close-work` reads the row whole against the code. |
| Overview `src/lib/`, `test/`, and `test/e2e/` rows | T5 | The edited rows | `close-work` reads each row whole. |
| Decision record | T1, T2, T3, T4, T5 | The criteria behind each listed choice green; the overview's `src/app/` and `src/lib/` rows | `close-work` confirms each choice appears in one of the two rows. |
| Delivery coordination | T1 | The spec's `Discovery` line | The navigator's record query for `intent:lot-count-and-write-off` |

The design facts below that the code cannot show (why Adjust wraps rather than widening the column) are owned at closeout by the overview's `src/app/` row.

## Design (LLD)

### Design decisions

Owned by: T2, T3, T4

- **Placement.** The Adjust component is the third child of the row `Status` renders in `recent-receipts.tsx`, after `CorrectDialog`. That row already wraps, and in the table look it sits in the 9.8rem actions column, justified to the end. The column holds the status and Correct (about 155 px) and no more, so Adjust wraps to a second line with its right edge level with Correct's. In the card look the row is the card's width, so Adjust follows Correct and wraps only when the text is large. No column width changes, and each table row grows by one button and the gap (about 50 px). Whether AC-0004 holds with the row's current centering or needs the actions cell aligned to the row's top is implementation-discovered; either way no column changes.
- **Component shape.** The Adjust component mirrors `CorrectDialog`: a root `div` whose first child is the button, so the row's existing quiet-button rule styles it; a native `dialog` opened with `showModal`; and the refusal alert and the panel's status region as direct children of the root `div`. The page's `status-has-message` variant matches exactly that shape, so a message or the panel takes a row of its own across the receipt, as Correct's do.
- **No list markup.** The dialog and the empty alert and status regions hold no `li`, `dl`, `dt`, or `dd`. Look checks in `look-pages.spec.ts` and `look-floor-pages.spec.ts` count those under Recent receipts, closed dialogs included.
- **The Reason group** is a `fieldset` with the radio group role and a `legend` in the `LABEL` style, so `aria-invalid` sits on the group. Each option label is in the dialog's body text style (16 px, regular weight, the ink color), beside its radio. Each radio is a native input sized to the control size, as the draft-review checkbox is, with the global focus ring. If axe or `checkPageState` refuses that shape, T3 records what it found and uses a `div` with the radio group role and `aria-labelledby` instead.
- **Refusals.** The dialog shows every refused state through one path, the receipt's alert, as `CorrectDialog` does, and AC-0063 holds every refused state to that path.
- **The panel** reuses `BeforeAfter` from `src/app/before-after.tsx` for the "Lot" table and `TotalsView` from `src/app/receiving/result-panel.tsx` with `stockView` and `priceChanges` for the Stock and Suggested price tables, the same calls the "Receipt corrected" panel makes.
- **The reason and note lines** come from the new `lot_adjustments` row, read back after the write, as Correct reads its reason back. The read is the only one that runs after the write and not before it, so revoking `select` on `lot_adjustments` once the page has loaded fails only the reads after the write.
- **The lbs field's description** is the lot's Remaining from the list's own row, formatted with `formatWeight`, passed in as text. The field's `aria-describedby` holds that text's id, and also the message's id when one shows.
- **The note** is trimmed with JavaScript `trim`. An empty result is left out of the call, so `adjust_lot`'s default stores null.

### Interfaces & contracts

Owned by: T1, T2

- `adjustLot(lotId, fields)` in `src/app/receiving/actions.ts`, bound per receipt where the list renders, as `correctReceipt` is. `adjustLot` from `src/lib/rpc.ts` is imported under another local name, as `correctReceipt` imports its call.
- The decision in a new module, `src/app/receiving/adjust-lot.ts`, takes `caller`, `readBefore`, `write`, and `readAfter`, as `decideCorrection` does, and returns idle, invalid, refused, or adjusted (with details, or null when the reads after the write failed).
- `readBefore` is `getLotFigures` plus `getStock` and `listFinishedPrices` for the lot's product. `readAfter` repeats them for the written lot and adds the latest-adjustment read. No batch list is read, since an adjustment restates no batch.
- The latest-adjustment read in `src/lib/receiving.ts` returns the lot's `lot_adjustments` row with the highest `stock_seq`: its reason and note. Operators read the table through its `operators_select` policy.
- The rules module, `src/lib/adjustment-input.ts`, parses the lbs, the reason, and the note into the call's input, reusing `NUMBER_TEXT` and `decimalPlaces` from `src/lib/number-text.ts`.
- `src/lib/failures.ts` gains the adjustment texts, a field-error mapping for the database's range refusal (`invalid new remaining lbs <n>, must be from 0 to <limit>`, read with a pattern like `WEIGHT_FLOOR`), the void refusal's mapping, an `adjustmentFailureMessage(error, stage)` built on `refusalMessage`, and `"adjustLot"` in `LoggedAction`.

### State & control flow

Owned by: T2, T3

- The server action revalidates `/receiving` only when the lot is adjusted and the reads after the write loaded, as `correctReceipt` does, so a failed read never swaps the panel for the error page.
- The waiting model is `CorrectDialog`'s: a ref set on press, Cancel returning early and the dialog's cancel event blocked while the request waits, a rejected action caught in the dialog and shown as the no-answer text, and a field refusal that arrives after the browser closed the dialog reopening it with the sent values.

### Failure, edge cases & resilience

Owned by: T1, T3

- The range refusal and the void refusal are the two database answers that name a cause the page can say plainly. Any other refusal goes through `refusalMessage`, as Correct's do.
- `voidMessage` and `correctMessage` in `test/e2e/receiving-page.ts` find an alert by the words "void" and "correct", and Adjust's void refusal says "void". The new helper finds Adjust's alert through the Adjust component's root, never by its words.

## Tasks

### T1: The adjustment rules and messages return what the criteria say

**Depends on:** none
**Touches:** `src/lib/adjustment-input.ts`, `src/lib/failures.ts`, `test/adjustment-rules.test.ts`

**Tests:**
- TDD on the pure rules, in a new Vitest file, `test/adjustment-rules.test.ts`.
- AC-0021, AC-0022, AC-0023: each rule's message for each listed input, and the parsed value for valid ones, including the trimmed note and the left-out empty note AC-0025 relies on.
- The message functions give AC-0040's text for range refusals with limits `60` and `60.000`, AC-0042's text for a void refusal, and each AC-0045 text for its stage and code, from errors built as `rpcError` builds them.

**Done when:** `test/adjustment-rules.test.ts` passes, `npm run typecheck` passes, and the full suite passes, run as `AGENTS.md` gives for the folder's stack.

### T2: The decision and the server action settle the caller, check the fields, write, and log as the criteria say

**Depends on:** T1
**Touches:** `src/app/receiving/adjust-lot.ts`, `src/app/receiving/actions.ts`, `src/lib/receiving.ts`, `test/save-adjustment.test.ts`

**Tests:**
- TDD on the decision with injected fakes, in a new Vitest file, `test/save-adjustment.test.ts`, shaped as `test/save-correction.test.ts` (its deps builder, `neverCalled`, and a `console.error` spy).
- AC-0024, AC-0045, AC-0046: each caller outcome, each field value that breaks a rule, and each failed call, with the fakes that must not run passed as `neverCalled`.
- AC-0047, AC-0048: each case pins `log.mock.calls.map((c) => c[0])` exactly, `[]` where nothing logs, and the cases run with a note none of the lines may contain.

**Done when:** `test/save-adjustment.test.ts` passes, `npm run typecheck` passes, and the full suite passes, run as `AGENTS.md` gives for the folder's stack.

### T3: Receiving records an adjustment through Adjust, and the existing suites hold

**Depends on:** T2
**Touches:** `src/app/receiving/adjust-dialog.tsx`, `src/app/receiving/recent-receipts.tsx`, `test/e2e/adjust.spec.ts`, `test/e2e/receiving-page.ts`, `test/e2e/correct.spec.ts`, `test/e2e/receiving.spec.ts`, `test/e2e/look-pages.spec.ts`, `test/e2e/list-search.spec.ts`, `test/global-setup.ts`, `docs/specs/lot-count-and-write-off/notes/verification-ledger.md`

**Tests:**
- Manual QA exercised by a new browser suite, `test/e2e/adjust.spec.ts`, against the local stack. It seeds lots A and B of the spec's worked example through the operations (`test/db.ts`), a batch drawing 40 lbs where AC-0040 needs one, and RAW-CHK through the invoice fixture for AC-0035.
- AC-0001, AC-0002, AC-0010, AC-0011, AC-0012, AC-0013, AC-0014, AC-0015, AC-0018, AC-0019, AC-0020, AC-0025, AC-0026, AC-0027, AC-0028, AC-0029, AC-0030, AC-0031, AC-0032, AC-0033, AC-0036, AC-0037, AC-0038, AC-0041, AC-0042, AC-0053, AC-0054, AC-0055, AC-0060, AC-0062, AC-0063: read from roles, accessible names and descriptions, focus, and the rows read back with SQL.
- AC-0034 reads 502's suggested price from `v_product_pricing` with SQL before and after the save and formats it as the page does. AC-0035 saves on a RAW-CHK lot.
- AC-0040 saves above the limit on the lot the batch drew from. AC-0062 holds the stock lock as `correct.spec.ts`'s database-refusal test does and waits for the timeout. AC-0063 deletes the operator's `private.operators` row, and in a second case revokes `select` on `lots` from `authenticated`, each after the page loads and each restored in a `finally` block. AC-0042 voids the lot through the operation after the page loads. AC-0043 clears the page's cookies after it loads, as `correct.spec.ts`'s session-ended test does. AC-0044 drops the request as `correct.spec.ts`'s dropped-connection test does.
- AC-0049 revokes `select` on `lot_adjustments` from `authenticated` after the page loads and grants it back after the check (the Design gives why only the reads after the write fail).
- AC-0064: manual QA on the folder's stack, after the folder check. Revoke `select` on `lots` and on `lot_adjustments` from `authenticated`, then run only T1's `test/adjustment-rules.test.ts` with Vitest. Vitest runs the global setup first, and that suite reads no table and grants nothing, so only the heal can grant either read back. Then read `has_table_privilege('authenticated', ...)` for both as true. Then read the heal block's diff: each grant runs only when its `has_table_privilege` check is false. Record both in the verification ledger.
- AC-0050, AC-0051, AC-0052: the request is captured and replayed as `correct.spec.ts`'s replay test does; AC-0052 edits the captured body before an operator replay.
- AC-0056 holds the stock lock as `correct.spec.ts`'s held-lock tests do, presses Escape twice in a row with no read between (in the probes, a Playwright read between the first two presses left the dialog open after the second), then releases the lock. AC-0054 presses Escape once and reads the dialog after it.
- AC-0039: the allowed edit to `list-search.spec.ts` adds Adjust's control record, so that test proves a found receipt shows Adjust.
- The allowed edits in the four suites the spec's Ask first rule lists, and no other change to them.

**Done when:** `test/e2e/adjust.spec.ts` and the four edited suites pass, and the verification ledger records AC-0064's staged run and diff read with the date.

### T4: Adjust sits, looks, and fits as the criteria say

**Depends on:** T3
**Touches:** `test/e2e/adjust.spec.ts`, `src/app/receiving/adjust-dialog.tsx`, `src/app/receiving/recent-receipts.tsx`

**Tests:**
- Manual QA exercised by the browser suite, in `test/e2e/adjust.spec.ts`.
- AC-0003, AC-0004, AC-0005: element boxes of Adjust, Correct, and the Received date in an untouched and an in-use receipt at rest, at each width.
- AC-0006, AC-0007, AC-0008: `WIDTHS` and `TEXT_SIZES` from `test/e2e/home-page.ts`, plus 1280 px at a 32 px root size set as `look-pages.spec.ts` sets one. The overflow is read from the button's own scroll and client sizes. The inside check compares all four edges of the button's box with the receipt's item and with the section (`expectButtonsInside` in `test/e2e/look-checks.ts` checks three edges, so the four-edge comparison is written in `test/e2e/adjust.spec.ts` and the helper stays as it is).
- AC-0009: computed styles of the two buttons in one receipt.
- AC-0016: the radio inputs' boxes. AC-0017: the computed font size, weight, and color of the two field labels and the legend, each read by name with `getComputedStyle`, against a probe colored `var(--color-ink-secondary)`, as `look-polish-forms.spec.ts`'s private label check reads labels; the four option labels are outside the check.
- AC-0061: `expectTablesFit` from `test/e2e/look-checks.ts` on the receipt's item with the panel showing.

**Done when:** `test/e2e/adjust.spec.ts` passes, and `test/e2e/look-polish-tables.spec.ts`, `test/e2e/look-pages.spec.ts`, and `test/e2e/look-floor-pages.spec.ts` pass with no change beyond T3's allowed edit.

### T5: The overview describes what shipped

**Depends on:** T4
**Touches:** `docs/architecture/overview.md`

**Tests:**
- Goal-based check: the spec's Durable Outputs rows for the overview, read against the code.

**Done when:** each overview row the spec names states its expected evidence.

### T6: The full suite and the diff reads are recorded

**Depends on:** T5
**Touches:** `docs/specs/lot-count-and-write-off/notes/verification-ledger.md`

**Tests:**
- AC-0057: goal-based check, the full suite, run as `AGENTS.md` gives for the folder's stack, after the folder check.
- AC-0058: manual QA, after `git fetch origin main`, `git diff "$(git merge-base origin/main HEAD)" -- test/` (every change since the branch's merge-base with the fetched main, the working tree included) and `git status --short test/` (new files), each change to an existing file matched to an Ask first entry as that entry names it.
- AC-0059: manual QA, `git diff "$(git merge-base origin/main HEAD)" -- test/e2e/receiving-page.ts` after the same fetch, every hunk an added export.

**Done when:** the verification ledger records each result with its date.

## Rollout

- **Delivery:** one app build, with no migration. Rollback is an app build without the Adjust component; adjustments already recorded stay, as `adjust_lot` keeps them.
- **Infrastructure:** none.
- **External-system integration:** none.
- **Deployment sequencing:** none on the local stacks. The hosted app gets the build later, with the owner's approval, as the overview's hosting section gives.

## Risks

- Each table row grows by about 50 px. A look check outside the Ask first list that pins a row's height would fail; T4's done-when runs the three look suites, and such a failure stops for an Ask first decision.
- If the Adjust component's message areas are not direct children of its root `div`, a refusal or the panel stays squeezed into the 9.8rem column. AC-0061 catches a panel that runs past its receipt.
- AC-0049's and AC-0063's revokes, and AC-0063's operator removal, change the test stack for one test each. Each test restores its change in a `finally` block. `resetTestData` restores neither grants nor the operator row, so within one run a failed restore shows as failures in the tests after it. The next run's global setup grants both reads back (AC-0064) and re-adds the operator row, so a killed run heals on the next start.
- The sale-invoice branch (PR #71) grows the same block of `test/global-setup.ts` for `v_sale_invoice` and `business_details`. Whichever of the two merges second keeps both sets of checks.
- The browser tests share the folder's stack with any other run on it. The folder check in `AGENTS.md` comes before every run.

## Changelog

<!-- Approvals only. -->

- 2026-12-07: spec approved by the coordinating session (meat-ops-69) on the owner's delegation
- 2026-12-07: plan approved by the coordinating session (meat-ops-69) on the owner's delegation
- 2026-12-07: amendment to AC-0054 and AC-0056 (while a save waits, the dialog stays open after the first Escape only) approved by the coordinating session (meat-ops-69) on the owner's delegation; its review round 1 was Clean
- 2026-12-07: T1 to T6 done on `feat/lot-count-and-write-off`; the implementation review closed after five rounds with every finding fixed or set aside with a reason (verification ledger)
