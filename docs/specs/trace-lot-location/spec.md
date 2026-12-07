# Spec: trace-lot-location

- **Status:** Approved <!-- Draft | Approved | Implementing | Shipped | Archived -->
- **Owner:** jaketlee07
- **Plan:** [`plan.md`](plan.md)
- **Constrained by:** the Outcome Guardrail, Boundary, Product-to-experience handoff, and `trace-lot-location` delivery contract in the intent [`docs/product/intents/trace-lot-location.md`](../../product/intents/trace-lot-location.md) and its parent [`docs/product/intents/warehouse-locations.md`](../../product/intents/warehouse-locations.md); the choices the coordinating session (meat-ops-69) made on the owner's delegation on 2026-12-07, recorded in the intent's Decomposition decisions; the hard rules in [`AGENTS.md`](../../../AGENTS.md); the lot-locations spec's criteria for `v_lot_locations`, for its access, and for a page with no location loaded ([`docs/specs/lot-locations/spec.md`](../lot-locations/spec.md)); the Access model in [`docs/architecture/overview.md`](../../architecture/overview.md)
- **Brief:** none
- **Discovery:** intent:trace-lot-location
- **Depends on:** spec:lot-locations
- **Contract:** none (one more read of an existing view, inside this app; no published interface)
- **Shape:** ui
- **Risk triggers:** multi-feature

> **Spec contract:** this document defines what "done" means. The implementing
> PR must match this spec, or update it. Verification must be derivable from it.
>
> **Not every section is contract.** `Agent Rules`, `Testing Strategy` and
> `Acceptance Criteria` define completion. `Durable Outputs` is also protected
> after approval: changing it needs an amendment. See
> new-spec's `references/spec-and-plan-contract.md`, "What needs an amendment
> after approval," for the full protected-section rule. `Outcome`, `What Changes`, `Follow-ons`
> and `Assumptions` are working material: they orient a reader and an author
> corrects them in place as the work teaches, without an amendment and without a review round.
> A review finding against working material is advisory: it cannot block, because nothing
> gates the text it cites. Marking the tiers is
> the spec's job; honouring them when a finding is adjudicated is the reviewing
> surface's.

The owners the `Constrained by` line names state the rules this work follows. The sections below are this spec's own limits.

## Outcome

On Trace, a raw lot's trace shows where its remaining lbs and each finished lot still on hand from it were last recorded, or "No location yet", so from one lookup the business owner names every place to pull stock in a recall. Until the developer loads the first location, Trace looks exactly as it does without this change.

## What Changes

- A read of the locations for one lot trace: whether any location is loaded, and the latest location of the raw lot and of each finished lot the trace lists, from `v_lot_locations`. It lives in `src/lib/trace.ts`, beside `getLotTrace`, and `getLotTrace` also returns the lot's id and each finished lot's id.
- The Trace page's raw lot lookup (`src/app/trace/page.tsx`) calls that read, and the lot trace (`src/app/trace/lot-trace.tsx`) shows the Location fact and the Location column. The `card-cols` look in `src/app/facts.tsx` gains a seven-pair form.
- A table variant for the five-column "Finished stock on hand from this lot" in `src/app/globals.css`.
- A new browser suite for locations on Trace, and a Vitest case for Ask's lot answer.
- The overview's `src/app/`, `src/lib/`, `test/`, and `test/e2e/` rows, and the `v_lot_locations` entry in `SYSTEM-SPEC.md`.

## Durable Outputs

This spec, its plan, and its verification ledger are kept under `docs/specs/trace-lot-location/`. At closeout, the documents below, the code, and the tests hold every lasting fact, and the folder cools through `close-work`.

| Semantic role | Applicability | Destination | Owner | Expected evidence | Closeout condition |
| --- | --- | --- | --- | --- | --- |
| Current product truth: the views | SYSTEM-SPEC's views list says which pages read each view. | `SYSTEM-SPEC.md` §4, the `v_lot_locations` entry | `work-loop` implementer | The entry names a raw lot's trace on Trace as a reader. | `close-work` reads the entry against the code. |
| Current architecture: the screens | The overview's `src/app/` row describes Trace's results. | `docs/architecture/overview.md`, the `src/app/` row | `work-loop` implementer | The row names the Location fact after "Raw on hand" for a lot with lbs left and how the lot's facts lay out with it, the Location column in "Finished stock on hand from this lot" and its five-column variant beside the four-column look and 31rem switch kept while no location is loaded, and that no location text shows while no location is loaded. | `close-work` reads the row whole against the code. |
| Current architecture: the data layer | The overview's `src/lib/` row describes each typed read. | `docs/architecture/overview.md`, the `src/lib/` row | `work-loop` implementer | The row names the location read beside `getLotTrace`, and that Ask's lot answer does not make it. | `close-work` reads the row against `src/lib/`. |
| Current architecture: the test suites | The overview's `test/` and `test/e2e/` rows list each suite. | `docs/architecture/overview.md`, the `test/` and `test/e2e/` rows | `work-loop` implementer | The rows name this spec's new suites, and the `test/e2e/` row lists every file that imports from `test/e2e/look-checks.ts` and what each imports, the new suite included. | `close-work` reads both rows whole. |
| Decision record | The coordinating session's choices of 2026-12-07 on the owner's delegation: a raw lot's trace only, no Location fact for a lot with no lbs left, no location text with no location loaded, and the words. | The intent's Decomposition decisions; the overview's `src/app/` row as current behavior | Owner | AC-0001 to AC-0007; the intent and the overview row | `close-work` confirms the overview states them as current behavior. |
| Delivery coordination | The intent names this spec as its leaf. | The intent's Decomposition; this spec's `Discovery` line | Lifecycle: `new-spec`, then `work-loop` | `navigate-intents` shows `spec:trace-lot-location` under `intent:trace-lot-location` with no delivery diagnostic. | `close-work` runs the navigator's record query for the intent. |
| User documentation | None. Meat Ops has no user guide. | None | None | None | None |
| Release history | None. The app has no version. | None | None | None | None |

## Agent Rules

### Always do

- Keep every lookup, figure, word, control name, role, and Tab order Trace shows, except where an acceptance criterion below changes one.
- Run the folder check and the test commands `AGENTS.md` gives for the folder's stack.
- Stop any app or test server you start by its own PID.

### Ask first

- Adding a package.

### Never do

- Add or change a migration, or any table, view, function, or operation in the database, the ones `lot-locations` adds included.
- Add a page, a route, or a folder under `src/`.
- Add a control on Trace that records or changes a location.
- Show on screen who moved a lot or when.
- Anything `AGENTS.md` hard rule 8 forbids. A real place name is real business data.

## Testing Strategy

- **Visual / manual QA exercised by the end-to-end (E2E) browser suite (AC-0001, AC-0002, AC-0003, AC-0004, AC-0005, AC-0006, AC-0007, AC-0008, AC-0018, AC-0009, AC-0010, AC-0011, AC-0012, and AC-0013)**: each is a fact, column, layout, page state, or error view the owner meets on Trace, read from the page's roles, text, and element boxes after the test seeds made-up locations and moves.
- **Goal-based regression check against the local stack in Vitest (AC-0014)**: Ask's answer is text a read returns, compared with and without the grants. It passes before the change too, and guards Ask's answer against the new read.
- **Goal-based check over the whole suite (AC-0015)**: the full suite passes.
- **Goal-based check, recorded in the verification ledger (AC-0016, AC-0017)**: a read of the branch's diff against the criteria.

## Acceptance Criteria

In these criteria, a location's name is made up, and the sale fixture is `saleFixture` in `test/db.ts`: lot A of 5,000 lbs and lot B of 3,000 lbs of RAW-TOM, then batch 1 and batch 2 of 502, which leave lot B with 1,000 lbs and, without the fixture's sale, finished lots of 4,620 lbs (batch 1) and 770 lbs (batch 2) on lot B's trace. A location is recorded for a lot by `move_lot`, as the operator. A list reads as a table when its header line shows, each item sits on one line with each value under its header name's column, and the labels are hidden from view: the check `expectTable` in `test/e2e/look-checks.ts` makes.

### With no location loaded

- [ ] **AC-0001.** With no row in `locations`, and lot B holding lbs with finished stock on hand from it, lot B's trace shows no "Location" label and no "No location yet" text, and at 600 px wide and the default text size, "Finished stock on hand from this lot" reads as a table under a header line that reads "Batch number", "Product", "Made", "Lbs on hand".

### The raw lot

- [ ] **AC-0002.** With at least one location, a raw lot with lbs left shows a fact labelled "Location" directly after "Raw on hand", whose value is the `location` that `v_lot_locations` gives for that lot: with Cooler A and Freezer loaded, after lot B moves to Cooler A and then to Freezer, lot B's trace reads Location "Freezer".
- [ ] **AC-0003.** With at least one location, a raw lot with lbs left and no move shows "No location yet" as its Location.
- [ ] **AC-0004.** With at least one location, a raw lot with no lbs left shows no Location fact, so its facts end with "Raw on hand": both for a lot moved to Cooler A and then set to 0 lbs with `adjust_lot`, and for a lot moved to Cooler A and then voided with `void_receipt`.

### Finished stock on hand

- [ ] **AC-0005.** With at least one location, each item in "Finished stock on hand from this lot" shows a pair labelled "Location" after "Lbs on hand", whose value is the `location` that `v_lot_locations` gives for that finished lot, or "No location yet" when it gives none: with batch 1's finished lot moved to Cooler A, lot B's list reads `[<batch 1>, "502 Smoked Turkey Drums Tom", "Oct 6, 2026", "4,620 lbs", "Cooler A"]`, then `[<batch 2>, "502 Smoked Turkey Drums Tom", "Oct 7, 2026", "770 lbs", "No location yet"]`.
- [ ] **AC-0006.** With at least one location, at 1280 px and the default text size, "Finished stock on hand from this lot" reads as a table under a header line that reads "Batch number", "Product", "Made", "Lbs on hand", "Location".

### Other results

- [ ] **AC-0007.** With at least one location, and every raw lot and finished lot holding stock moved to one, a sale's trace and the raw lot finder's list each show no "Location" label, no "No location yet" text, and no location's name.

### Layout and page state

- [ ] **AC-0008.** With a location named "Overflowblastfreezerholdingareabackdocks" (40 letters, no space) recorded for lot B and for a finished lot on hand from it, at 390 px, 1024 px, and 1280 px, at the default text size and with the browser's text size at 20 px, each location name in lot B's trace shows whole inside the element that holds it, wrapping onto more lines rather than overflowing it or being cut off.
- [ ] **AC-0018.** At 1280 px and the default text size, a lot trace's facts run in three columns. There, in AC-0008's case, each of lot B's fact values, Location included, shows whole inside the card, and a lot trace with no Location fact, whether or not a location is loaded, keeps its six facts where they sit today: Raw product, Received, and Cost per lb on the first row, and Vendor, Weight received, and Raw on hand on the second.
- [ ] **AC-0009.** In AC-0008's cases, `/trace` does not scroll sideways.
- [ ] **AC-0010.** In AC-0008's case, with the `TEXT_SPACING` overrides in `test/e2e/stock-by-lot.spec.ts` (WCAG 1.4.12), at the default text size, both at 1280 px and at the narrowest whole-pixel viewport width at which the header line of "Finished stock on hand from this lot" shows, each value in that list stays inside its own cell.
- [ ] **AC-0011.** In AC-0010's cases, no run of digits, commas, and points in that list splits across lines.
- [ ] **AC-0012.** The browser suite's page-state check (`checkPageState`) reports no violation on lot B's trace with its Location fact and a finished stock list with locations showing.

### Reads

- [ ] **AC-0013.** When the database refuses the operator's read of `locations` or of `v_lot_locations`, a raw lot's trace shows Trace's error view, with the heading "Trace" and "Couldn't load this page.", and no lot facts.
- [ ] **AC-0014.** With select on `locations` and on `v_lot_locations` revoked from `authenticated`, Ask's answer for the sales from lot B (the `lot_sales` query) returns the same text it returns with both granted.

### Regressions

- [ ] **AC-0015.** The full suite passes, run as `AGENTS.md` gives for the folder's stack, the golden costing suite included.
- [ ] **AC-0016.** Read from the branch point with `main`, no file under `supabase/migrations/` is added or changed.
- [ ] **AC-0017.** Read from the branch point with `main`, tracked and untracked, no expectation in an existing test file changes. A test added to an existing file is not a changed expectation.

## Follow-ons

none

## Assumptions

- Technical: `lot-locations` is approved at `aa101a6` and not yet built: this contract rests on its approved `v_lot_locations`, the view's access, `move_lot` and its refusals, and its test reset, which empties `locations` and `lot_moves`. An amendment there that changes any of these changes the criteria here (settled by: the lot-locations build and its approver).
- Technical: experience-design pack not installed: design intent for this surface is ungrounded. Trace's existing lists and Today's "Stock by lot" stand in.
- Product: how many finished lots one raw lot feeds is unknown until the real data loads: how long the finished stock list grows in a real recall is ungrounded.
