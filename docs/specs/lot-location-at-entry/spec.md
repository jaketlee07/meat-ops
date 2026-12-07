# Spec: lot-location-at-entry

- **Status:** Implementing <!-- Draft | Approved | Implementing | Shipped | Archived -->
- **Owner:** jaketlee07
- **Plan:** [`plan.md`](plan.md)
- **Constrained by:** the Outcome Guardrail, Boundary, Product-to-experience handoff, and `lot-location-at-entry` delivery contract in the intent [`docs/product/intents/lot-location-at-entry.md`](../../product/intents/lot-location-at-entry.md) and its parent [`docs/product/intents/warehouse-locations.md`](../../product/intents/warehouse-locations.md); the `lot-locations` spec and design approved at `aa101a6` ([`docs/specs/lot-locations/`](../lot-locations/spec.md)); the design [`design.md`](design.md); the choices the coordinating session (meat-ops-69) made on the owner's delegation on 2026-12-07; the hard rules in [`AGENTS.md`](../../../AGENTS.md); [`SYSTEM-SPEC.md`](../../../SYSTEM-SPEC.md) §4, §5, §6, and §11; the Access model and Write path in [`docs/architecture/overview.md`](../../architecture/overview.md)
- **Brief:** none
- **Discovery:** intent:lot-location-at-entry
- **Depends on:** spec:lot-locations
- **Contract:** none (three operations that only this app calls; no published interface)
- **Shape:** mixed
- **Risk triggers:** security-boundary, structural-interface, persistent-representation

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

The owners the `Constrained by` line names state the rules this work follows. The sections below are this spec's own limits.

## Outcome

When the business owner enters a receipt on Receiving, saves an invoice's receipts, or records a batch on Production, they can pick where the new lot goes in the same step, and Today's Stock by lot shows the lot there. Success is a lot entered with a location showing at that location, with that location's lbs for its product up by the lot's lbs, while a lot entered with the field left blank, and every save while no location is loaded, records exactly what it records without this change.

## What Changes

- `receive_lot`, `produce_batch`, and `confirm_import_draft` each take an optional location and, when one is given, write the new lot's first move: one new migration in `supabase/migrations/`.
- The row and function types: `src/lib/database.types.ts`, regenerated.
- The calls `receiveLot`, `produceBatch`, and `confirmImportDraft` carry the location: `src/lib/rpc.ts`. The unknown-location texts: `src/lib/failures.ts`. One check of a posted location value against the location list, shared by the three saves: a new `src/lib/location-input.ts`.
- Receiving's page reads, form, save decision, action, and result panel: `src/app/receiving/`.
- Production's page reads, form, save decision, action, and result panel: `src/app/production/`.
- The invoice review's reads, form, save decision, action, and saved result: `src/app/invoices/`.
- The engine entries, the write path, the invoice save, and the developer's read for the intent's kill line: `SYSTEM-SPEC.md` §5 and `docs/architecture/overview.md`.

## Durable Outputs

This spec, its plan, its design, and its verification ledger are kept under `docs/specs/lot-location-at-entry/`. At closeout, the documents below, the code, and the tests hold every lasting fact, and the folder cools through `close-work`.

| Semantic role | Applicability | Destination | Owner | Expected evidence | Closeout condition |
| --- | --- | --- | --- | --- | --- |
| Current product truth: the engine | §5 describes what each operation records and refuses. | `SYSTEM-SPEC.md` §5, the "Receive raw" and "Produce a batch" entries | `work-loop` implementer | Each entry says the operation takes an optional location, refuses one that does not exist before any lock, and with one records the lot's first move in the same transaction, changing no lbs and no cost. | `close-work` reads both entries against the migration. |
| Current architecture: the write path and the invoice save | The overview's Write path lists what each operation writes, and its invoice paragraph says how a draft is saved. | `docs/architecture/overview.md`: the Write path and the `confirm_import_draft` paragraph | `work-loop` implementer | The Write path says `receive_lot` and `produce_batch` write a `lot_moves` row when given a location; the invoice paragraph says one location goes to every lot a draft saves. | `close-work` reads both against the migration. |
| Current architecture: the signatures and the hosted re-check | The overview names `produce_batch`'s argument count, and its hosted re-check names the current drop-and-recreate migration, so the Data API is checked to serve the new signatures after a push. | `docs/architecture/overview.md`: the `supabase/migrations/` row, the `labor_rate` paragraph's sentence on `produce_batch`'s arguments, and the "Re-check after a push" item | `work-loop` implementer | The `supabase/migrations/` row gives the three new signatures, each with an optional location last, and its mention of the crew columns names the nine-argument `produce_batch` in place of "the eight-argument `produce_batch`". The `labor_rate` paragraph's sentence gives `produce_batch`'s nine arguments, the last an optional location. The re-check item names this spec's migration and the three operations it replaces as the current drop-and-recreate case, in place of `crew_labor.sql` and the eight-argument `produce_batch`. | `close-work` reads each against the migration. |
| Current architecture: the data layer and suites | The overview's `src/lib/`, `test/`, and `test/e2e/` rows list each module and suite. | `docs/architecture/overview.md`, those three rows | `work-loop` implementer | The `src/lib/` row names `location-input.ts` and the location on the three calls; the `test/` row names `lot-location-at-entry.test.ts`; the `test/e2e/` row names `lot-location-at-entry.spec.ts`. | `close-work` reads each row whole against the code. |
| Current architecture: the screens | The overview's `src/app` row describes each page's controls. | `docs/architecture/overview.md`, the `src/app` row | `work-loop` implementer | The row names the optional Location field on Receiving, Production, and the invoice review, and states its rules: shown only while at least one location is loaded, labelled "Location (optional)" with "No location yet" first, its place on each form, back to "No location yet" after a save, the result's Location fact, and the Location row on Production's "Check this batch" step. | `close-work` reads the row whole against the code. |
| Maintainer procedure: the kill-line read | The intent's kill line reads the lots entered in its 2 weeks with no `lot_moves` row, split by form. `lot-locations` keeps its history query in the Access model. | `docs/architecture/overview.md`, the Access model's `lot_moves` paragraph | `work-loop` implementer | The paragraph names the operations that write `lot_moves`: `move_lot`, `receive_lot`, and `produce_batch`, with `confirm_import_draft` writing through `receive_lot`. It gives `design.md` section 6's query and says what it counts. | `close-work` reads the paragraph against the migration and runs the query on a local stack. |
| Decision record | The coordinating session's choices of 2026-12-07 on the owner's delegation: the field's place, label, and empty-list rule, the reset after a save, the result line, the check step's Location row, the refusal and its order, and one location per invoice draft. | This spec's criteria and `design.md`; the overview rows above as current behavior | Owner | AC-0007, AC-0008, AC-0012 to AC-0014, AC-0017, AC-0019 to AC-0021, AC-0029, AC-0032, AC-0033, AC-0034; the overview rows | `close-work` confirms the overview states them as current behavior. |
| Delivery coordination | The intent names this spec as its leaf. | The intent's Decomposition; this spec's `Discovery` line | Lifecycle: `new-spec`, then `work-loop` | `navigate-intents` shows `spec:lot-location-at-entry` under `intent:lot-location-at-entry` with no delivery diagnostic. | `close-work` runs the navigator's record query for the intent. |
| User documentation | None. Meat Ops has no user guide. | None | None | None | None |
| Release history | None. The app has no version. | None | None | None | None |

## Agent Rules

### Always do

- Keep every figure, control name, role, and Tab stop the existing pages show, except where an acceptance criterion below changes one.
- Use made-up location names in every test, fixture, and doc.
- Build on a stack the coordinating session assigns, after `lot-locations` has merged. Run the folder check and the test commands `AGENTS.md` gives for the folder's stack.
- Stop any app or test server you start by its own PID.

### Ask first

- Any change to a database table, view, policy, or function other than `receive_lot`, `produce_batch`, and `confirm_import_draft`.
- Changing an expectation in an existing test beyond what AC-0028 allows.
- Applying the migration to the hosted project.
- Stopping any service of a local Supabase stack.

### Never do

- Anything the delivery contract's Boundaries in the intent rule out, a new dependency or a new outbound call among them.
- Anything `AGENTS.md` hard rule 8 forbids. A real place name is real business data.
- Store a lot's location anywhere but `lot_moves`, or change anything `lot-locations` owns: `locations`, `lot_moves`, its views, `move_lot`, or Today's Stock by lot.
- Pre-fill, guess, or require a location, or add a location field to any page but the three this spec names.

## Testing Strategy

- **TDD against the local stack in Vitest (AC-0001, AC-0002, AC-0003, AC-0004, AC-0005, AC-0006, AC-0007, AC-0008, AC-0009, AC-0010, AC-0011, AC-0029, and AC-0030)**: each is a row, a refusal, a lock, or a catalog entry the database returns, checked against worked calls, each role, `pg_locks`, and the catalog. AC-0009, AC-0010, and AC-0029 read locks on the build's own stack, which can happen only once `lot-locations` has merged.
- **Visual / manual QA exercised by the end-to-end (E2E) browser suite (AC-0012, AC-0013, AC-0014, AC-0015, AC-0016, AC-0017, AC-0018, AC-0019, AC-0020, AC-0021, AC-0023, AC-0024, AC-0025, AC-0031, AC-0032, AC-0033, and AC-0034)**: each is a control, a Tab stop, a message, a result line, a row the browser's save wrote, or a layout the owner meets, read from the page's roles, text, and element boxes and from the rows the test reads back.
- **Goal-based check over the whole suite (AC-0026)**: the full suite passes.
- **Goal-based check, recorded in the verification ledger (AC-0027, AC-0028)**: a read of the branch's diff against the criteria's lists.

## Acceptance Criteria

In these criteria, Cooler A is a made-up location loaded through `pg`, a raw lot is a row of `lots`, and a finished lot is a row of `finished_goods`. "The base" is `main` at this branch's branch point. A lot's first move is a `lot_moves` row naming that lot, with an empty `from_location_id`, the given location's id as `to_location_id`, the calling operator's user id as `moved_by`, and a `moved_at` equal to that lot's `created_at`, or for a finished lot its batch's `created_at`.

### The operations

- [ ] **AC-0001.** An operator's `receive_lot` given Cooler A returns its new lot and writes exactly one `lot_moves` row, that lot's first move to Cooler A.
- [ ] **AC-0002.** An operator's `produce_batch` given Cooler A writes exactly one `lot_moves` row, the first move of the batch's finished lot to Cooler A.
- [ ] **AC-0003.** An operator's `confirm_import_draft` given Cooler A, saving a draft with two lines ticked and one unticked, writes exactly two `lot_moves` rows: the first move of each lot it saves, each to Cooler A.
- [ ] **AC-0004.** A location changes no other row: for each of the three operations, on two identical fixtures, the same call made once with no location and once given Cooler A leaves every `public` table other than `lot_moves` holding the same rows, compared with each row's generated columns left out: its `id`, every `timestamptz` column, every column filled from a sequence (an identity order number, `production_batches.stock_seq`), a generated lot or batch number, and any column that holds another row's generated id.
- [ ] **AC-0005.** Each of the three operations, called with the location left out and called with it null, writes no `lot_moves` row.
- [ ] **AC-0006.** An app build from before this change keeps saving: each of the three operations, called through the stack's REST API as an operator with exactly the arguments the base's `src/lib/rpc.ts` sends, saves and returns its rows carrying the values sent: `receive_lot` a lot with the product, vendor, weight, unit cost, and received date sent; `produce_batch` a batch with the finished product, raw lbs in, and production date sent; and `confirm_import_draft` one lot for each line sent, with that line's product, vendor, weight, unit cost, and received date.
- [ ] **AC-0007.** Each of the three operations refuses a location id that `locations` does not hold, raises a message that reads `<operation>: That location doesn't exist` (`receive_lot: `, `produce_batch: `, or `confirm_import_draft: ` before the text), and leaves every `public` table as it was.
- [ ] **AC-0008.** Each operation checks the location after every check it makes before its first lock, and before every check after that lock. So a call with an unknown location raises, and changes no row:
  - SQLSTATE 42501 when the caller is a signed-in non-operator;
  - the existing refusal when the call also fails the last check its operation makes before its first lock: `receive_lot` with a vendor id `vendors` does not hold raises its invalid-vendor refusal, `produce_batch` for a finished product whose raw input is inactive raises its raw-input-inactive refusal, and `confirm_import_draft` with two lines, only the second of which has a received date that is not a date, raises that line's not-a-valid-date refusal;
  - `<operation>: That location doesn't exist` when the call would fail a check after the first lock: `produce_batch` asking for more raw lbs than are on hand, and `confirm_import_draft` with a draft id that does not exist.
- [ ] **AC-0029.** An unknown location is refused before any lock: while a `pg` session holds the raw product's `inventory_balances` row `FOR UPDATE`, `receive_lot` and `produce_batch` with an unknown location each raise `That location doesn't exist` without waiting on that session, and while a `pg` session holds a draft's `import_drafts` row `FOR UPDATE`, `confirm_import_draft` for that draft with an unknown location does the same.
- [ ] **AC-0009.** Each operation given a location takes its existing first lock before it locks or writes any other row:
  - `receive_lot` and `produce_batch`: while a `pg` session holds the raw product's `inventory_balances` row `FOR UPDATE`, the call waits on that row, and while it waits, `pg_locks` shows its backend holding a `RowShareLock` or `RowExclusiveLock` relation lock on no table or index other than `inventory_balances` and its primary key;
  - `confirm_import_draft`: while a `pg` session holds the draft's `import_drafts` row `FOR UPDATE`, the call waits on that row, and while it waits, `pg_locks` shows its backend holding a `RowShareLock` or `RowExclusiveLock` relation lock on no table or index other than `import_drafts` and its indexes.
- [ ] **AC-0010.** A save given a location waits on no lock beyond its first: each call below returns without waiting on the `pg` session and writes its first move or moves:
  - while a `pg` session that has renamed Cooler A holds its transaction open: `receive_lot`, `produce_batch`, and `confirm_import_draft`, each given Cooler A;
  - while a `pg` session holds an existing RAW-TOM lot's `lots` row `FOR UPDATE`: `receive_lot` of RAW-TOM given Cooler A;
  - while a `pg` session holds 502's `products` row `FOR NO KEY UPDATE` and an existing 502 finished lot's `finished_goods` row `FOR UPDATE`, as a move of that finished lot does: `produce_batch` of 502 given Cooler A.
- [ ] **AC-0011.** In the catalog, `public` holds exactly one function named each of `receive_lot`, `produce_batch`, and `confirm_import_draft`, with these argument types: `receive_lot(uuid, uuid, numeric, numeric, date, text, text, uuid)`, `produce_batch(uuid, numeric, numeric, date, text, text, numeric, numeric, uuid)`, and `confirm_import_draft(uuid, jsonb, uuid)`. Each runs as `SECURITY DEFINER` with its only setting `search_path=""`.
- [ ] **AC-0030.** In the catalog, `authenticated` holds EXECUTE on each of those three functions, and `anon`, `service_role`, and `public` hold none.

### The forms

- [ ] **AC-0012.** With no row in `locations`, Tab on Receiving's New receipt form, on Production's batch form, and on the invoice review reaches exactly the stops it reaches at the base, in the same order, and no control labelled "Location (optional)" shows.
- [ ] **AC-0013.** With at least one location, each of the three forms has a select labelled "Location (optional)" whose options are "No location yet", chosen when the page loads, then every location in name order ignoring letter case.
- [ ] **AC-0014.** With at least one location, Tab reaches the Location select once, and every other stop keeps its base order: on Receiving after Notes and before Save, on Production after Crew hours and before Save, and on the invoice review after the last line's last control and before Save receipts.
- [ ] **AC-0015.** Saving from each form with Cooler A chosen leaves each lot the save made at Cooler A in `v_lot_locations`: the receipt's lot on Receiving, the batch's finished lot on Production, and each ticked line's lot on the invoice review.
- [ ] **AC-0016.** With no RAW-TOM lbs on hand and Cooler A loaded, a 500-lb RAW-TOM receipt saved on Receiving with Cooler A chosen shows on Today's Stock by lot with "Location" reading "Cooler A", and RAW-TOM's location totals line reads "Cooler A: 500 lbs".
- [ ] **AC-0017.** After a save, the result shows a "Location" fact reading the chosen location's name exactly when one was chosen: Receipt saved after "Cost per lb"; the batch result after "Cost per finished lb"; and the invoice's Saved receipts once, before the lot cards, with no lot card showing one.
- [ ] **AC-0018.** With at least one location loaded, a save from each form with "No location yet" chosen writes no `lot_moves` row.
- [ ] **AC-0031.** With at least one location loaded, a save from each form with "No location yet" chosen is saved: Receiving shows "Receipt saved", Production shows its batch result, and the invoice review shows its Saved receipts.
- [ ] **AC-0033.** With no row in `locations`, Production's "Check this batch" step shows no "Location" row.
- [ ] **AC-0034.** With at least one location, Production's "Check this batch" step lists a "Location" row after "Crew", reading the chosen location's name, or "No location yet" when the field was left blank.
- [ ] **AC-0019.** After a save on Receiving and after a save on Production, the Location select shows "No location yet".
- [ ] **AC-0020.** Only a saved result resets the Location select: after a refused save it keeps the location chosen before Save. Each form is checked with a refusal from its own rules (no weight on Receiving, no raw lbs in on Production, no line ticked on the invoice review) and one from the database (a product made inactive after the page loaded on Receiving and on the invoice review, and more raw lbs than are on hand on Production).
- [ ] **AC-0021.** When the posted location value names no row of `locations` at Save, whether an id `locations` does not hold or a value that is not an id at all, the form shows its refusal text and writes no row: "The receipt wasn't saved. That location doesn't exist. Reload to see the latest locations." on Receiving, "The batch wasn't saved. That location doesn't exist. Reload to see the latest locations." on Production, and "The receipts weren't saved. That location doesn't exist. Reload to see the latest locations." on the invoice review.
- [ ] **AC-0032.** After AC-0021's refusal, every field of the form keeps the value it had when Save was pressed.

### Layout and page state

- [ ] **AC-0023.** The browser suite's page-state check (`checkPageState`) reports no violation on `/receiving`, `/production`, and the invoice review with the Location select showing, on Production's "Check this batch" step with a Location row showing, and on each result with a Location fact showing.
- [ ] **AC-0024.** With a made-up location named "Overflowblastfreezerholdingareabackdocks" (40 letters, no space) loaded, at 390 px, 1024 px, and 1280 px, at the default text size and with the browser's text size at 20 px, each form's Location select stays inside the form's column and no page scrolls sideways.
- [ ] **AC-0025.** With that location chosen, at the same widths and text sizes, each result's Location fact and Production's "Check this batch" Location row show the whole name inside the element that holds it, wrapping onto more lines rather than overflowing it or being cut off.

### Regressions

- [ ] **AC-0026.** The full suite passes, run as `AGENTS.md` gives for the folder's stack, the golden costing suite included.
- [ ] **AC-0027.** Read from the branch point with `main`, the only migration change is this spec's one new migration, and the only database functions it changes are `receive_lot`, `produce_batch`, and `confirm_import_draft`. It changes no table, view, or policy.
- [ ] **AC-0028.** Read from the branch point with `main`, tracked and untracked, the only changed expectation in an existing test file is `test/crew-labor.test.ts`'s catalog test of `set_labor_rate` and `produce_batch`, whose `produce_batch` signature gains `uuid` as its last argument type. The values, names, and orders that test asserts are otherwise unchanged. A test added to an existing file is not a changed expectation.

## Follow-ons

- One lock-wait helper: `test/batch-reversal.test.ts` and `test/lot-moves.test.ts` each keep a local copy of `relationsHeldWhileWaiting`, which `test/db.ts` now exports. A fix to how a wait is detected must reach all three until those two suites import the shared one.
- One layout measurement for the location browser specs: `test/e2e/lot-locations.spec.ts`, `test/e2e/trace-locations.spec.ts`, and `test/e2e/lot-location-at-entry.spec.ts` each measure a wrapped value with their own helper. One shared helper that checks every ancestor for clipping would keep a fix to one from missing the others.

## Assumptions

- Defaulted: Product: with no location loaded, no form shows a Location field. Default: as AC-0012 states, so the migration can reach the hosted project before the list is loaded; if wrong: AC-0012 and the forms' empty-list rule change (settled by: the coordinating session).
- Defaulted: Product: the field's label, first option, and place on each form, its reset after a save, and the result's Location fact. Default: as AC-0013, AC-0014, AC-0017, AC-0019, and AC-0020 state; if wrong: those criteria change (settled by: the coordinating session).
- Defaulted: Product: the unknown-location refusal, its texts, and its order after each operation's existing checks. Default: as AC-0007, AC-0008, AC-0021, and AC-0029 state; if wrong: those criteria and the strings change (settled by: the coordinating session).
- Defaulted: Technical: the names `locations`, `lot_moves`, `v_lot_locations`, `listLocations`, and `p_location_id` come from the `lot-locations` spec and design approved at `aa101a6`. Default: as approved; if its build renames any, this spec is amended before its own build (settled by: the coordinating session).
- Defaulted: Technical: the hosted project. Default: the build changes only the local stacks; the migration reaches the hosted project later, after `lot-locations`' migrations, with the owner's approval; if wrong: a hosted task joins the plan (settled by: the owner).
- Technical: the lock order in `design.md` section 4 is read from the base's function bodies and `lot-locations`' approved design, not yet probed, because `lot_moves` exists only on `feat/lot-locations` until it merges. AC-0009, AC-0010, and AC-0029 prove it on the build's own stack; if either fails, the design is revisited before the build continues (settled by: the build).
- Technical: experience-design pack not installed: design intent for this surface is ungrounded. The existing optional fields ("Notes (optional)", "Crew size (optional)") and the vendor select stand in.
- Product: whether whoever enters a lot knows where it goes at that moment is the intent's riskiest assumption, ungrounded until the first 2 weeks of real use.
