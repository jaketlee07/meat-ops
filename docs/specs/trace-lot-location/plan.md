# Plan: trace-lot-location

- **Spec:** [`spec.md`](spec.md)
- **Status:** Approved <!-- Drafting | Approved | Executing | Done -->
- **Repository anchors:** the Access model and the Areas table in `docs/architecture/overview.md`, and the lot-locations spec and plan (`docs/specs/lot-locations/`), which define `locations`, `move_lot`, and `v_lot_locations`. Analogous production work: `getLotTrace` in `src/lib/trace.ts` with `src/app/trace/page.tsx` and `src/app/trace/lot-trace.tsx` (the read Trace awaits and the part that renders it, with `src/app/trace/error.tsx` as its error view), and the finished stock list's container variant in `src/app/globals.css` (a list that is cards in a narrow container and a table in a wide one). Their tests: `test/sales-data.test.ts` and `test/corrections-data.test.ts` (the lot trace read), `test/e2e/trace.spec.ts` and `test/e2e/look-floor-pages.spec.ts` (the lot trace and its layout), and the refused-read pattern in `test/e2e/ask-page.ts` and `test/e2e/home-page.ts` (revoke a grant, check the error view, restore it). Named uncertainty: the container width at which the five-column list becomes a table, and the helpers the lot-locations build adds to `test/db.ts` for loading a location and moving a lot, are `implementation-discovered`.

> **Plan contract:** this is the implementation strategy. After approval, a
> change needs an **amendment** only when it touches the spec's protected
> sections (contract, scope and non-goals, durable outputs, agent rules, testing
> strategy, acceptance criteria, accepted risk) or its `Terminal Intent`. A change
> to tasks, tests, stubs, design, or approach needs none: the controller makes it
> as an in-envelope working-plan change while no execution attempt is open.
> Execution observations belong in `docs/specs/trace-lot-location/notes/verification-ledger.md`.
>
> **Not every field is contract.** `Touches`, `Tests` and `Done when` are what a
> completion gate reads. `Design`, `Approach`, `Grounding` and `Risks` are working
> material the controller corrects in place while no attempt is open.

## Approach

The data layer comes first. `getLotTrace` gains the lot's id and each finished lot's id, and a new read beside it, `getLotLocations`, returns whether any location is loaded and the latest location of each of those ids from `v_lot_locations`. Its Vitest suite proves the values against the view and proves that Ask's lot answer, which also calls `getLotTrace`, does not depend on the new read. Trace then awaits the new read after `getLotTrace` and shows the Location fact and column, and a new browser suite checks the facts, the layout, the page state, and the error view. The durable docs and the recorded runs close the work. The riskiest part is keeping Trace exactly as it is while no location is loaded: the finished stock list keeps its four columns and its switch width in that case. AC-0001's 600 px check proves the list's switch width, AC-0018's check with no location loaded proves the lot facts' places, and the existing trace and look tests, run unchanged, prove the rest of each list and fact.

## Constraints

- `AGENTS.md` hard rules 3, 4, 6, and 8, and `SYSTEM-SPEC.md` §11.
- The build branches from `main` only after `lot-locations` merges, because every read here and every seed step needs its table, view, and operation.
- The Access model in `docs/architecture/overview.md`: the reads run as the signed-in operator through the page's own client, and `v_lot_locations` and `locations` already allow operators only.
- Test setup writes the ledger only through the operations (`test/db.ts`). A location is loaded with the helper the lot-locations build adds to `test/db.ts`, which inserts a made-up location through `pg`, and a lot is placed only through `move_lot` with its `moveCall` builder.
- Every install is `npm ci --ignore-scripts`. Before any reset or test run, run the folder check in `AGENTS.md`. The build folder's stack is set when the folder is made: on stack A its full run is `npm test`, and on stack B it is `E2E_PORT=3200 npm test`. The stack holds `main`'s migrations, the lot-locations migration included, at every test run.
- Tailwind v4 scans the docs, so this plan and the spec name no utility class.

## Construction tests

Most construction tests live under each task's `Tests:`.

**Integration tests:** `test/access.test.ts` walks every relation in `public`. This work adds none, so it runs unchanged.

**Manual verification:** AC-0016's and AC-0017's diff read, in T4.

## Durable-output map

| Durable output | Tasks | Implementation evidence | Closeout evidence |
| --- | --- | --- | --- |
| `SYSTEM-SPEC.md` §4, the `v_lot_locations` entry | T3 | The entry names a raw lot's trace as a reader | `close-work` reads it against the code. |
| Overview `src/app/` and `src/lib/` rows | T3 | The edited rows | `close-work` reads each row whole. |
| Overview `test/` and `test/e2e/` rows | T3 | The new suites named, and the `test/e2e/` row's list of every file that imports from `look-checks.ts`, with what each imports, made whole | `close-work` reads both rows. |
| Decision record | T2, T3 | AC-0001 to AC-0007 green; the overview's `src/app/` row | `close-work` confirms the row. |
| Delivery coordination | T1 | The spec's `Discovery` line | The navigator's record query for `intent:trace-lot-location` |

The design facts below that the code cannot show (why the location read is separate from `getLotTrace`, and why the list keeps four columns while no location is loaded) are owned by the overview's `src/lib/` and `src/app/` rows at closeout.

## Design (LLD)

### Design decisions

- The location read is its own function, `getLotLocations`, called only by the Trace page. `getLotTrace` stays one read that Ask's lot answer (`lotSales` in `src/lib/ask-answers.ts`) also calls, so Ask reads nothing new, and a refused location read cannot change Ask's answer. Traces to AC-0013 and AC-0014.
- "A location is loaded" means `locations` holds at least one row. It is the same test lot-locations uses on Today, so Trace and Today show or hide location text together, and the hosted migration can land before the list is loaded. Traces to AC-0001.
- `getLotLocations` reads `locations` and `v_lot_locations` every time a lot trace opens, whether or not a location is loaded. A refused read of either therefore always reaches the error view, and the read has one path. Traces to AC-0013.
- The lot's own location shows only while `remainingLbs` is above 0. A void receipt leaves 0 lbs (`SYSTEM-SPEC.md`, "Void a receipt"), so one rule covers an emptied lot and a voided one, though `v_lot_locations` keeps a row for each. Traces to AC-0004.
- With a Location fact, the lot's facts would be a seventh pair in a look laid out for exactly six: where the lot section is at least 53rem wide, the `card-cols` look in `src/app/facts.tsx` sets three columns of two rows, filled column by column, so a seventh pair would open a fourth column sized to its content. That look gains a seven-pair form that keeps three columns and puts Location after the six; where it sits is `implementation-discovered`. The six-pair form stays as it is. Traces to AC-0018.
- While no location is loaded, the finished stock list renders exactly as it does today: four columns, the same header line, and the same 31rem switch. Only with a location loaded does it take a fifth column, under its own container variant whose width is `implementation-discovered`. The four column minimums, their three gaps, and the side padding come to about 30.1rem against today's 31rem switch, and a fifth column with the Product column's 8rem minimum adds about 8.4rem, so the new switch sits near 39rem. Traces to AC-0001, AC-0005, and AC-0006.

Owned by: T1, T2

### Data & schema

- No migration and no change to any database object.
- `getLotTrace` already selects the lot's `id`; its result now returns it, and its `finished_goods` select adds `id`. These are the `stock_id` values `v_lot_locations` uses: `lots.id` for kind `raw`, and `finished_goods.id` for kind `finished`.
- `getLotLocations` reads `locations` for at most one `id`, and `v_lot_locations` for `kind`, `stock_id`, and `location`, filtered to the raw lot's id and the trace's finished lot ids. The view holds at most one row per lot, so the read returns at most one row per id the trace lists.
- Traces to AC-0002, AC-0003, and AC-0005.

Owned by: T1

### Interfaces & contracts

- `LotTrace.lot` gains `id`, and `LotFinishedStock` gains `id`. Every other field, and the order of every list, stays as it is.
- `getLotLocations(client, trace)` returns, or throws `getLotLocations failed: <message>` on a refused read, as every other read in `src/lib/trace.ts` words its failure. Its result must tell "no location is loaded" apart from "this lot has no location", and give each listed id's location name or none; its exact shape is `implementation-discovered`.
- Traces to AC-0002, AC-0003, AC-0005, AC-0013, and AC-0014.

Owned by: T1

### Component / module decomposition

- `src/app/trace/page.tsx` awaits `getLotTrace`, then, when a lot was found, `getLotLocations`, and passes both to `LotTraceView`. A sale's trace and the raw lot finder are not touched.
- `src/app/trace/lot-trace.tsx` adds the "Location" pair to the lot's facts after "Raw on hand", and to each finished stock item after "Lbs on hand", with a fifth header name, all only while a location is loaded.
- `src/app/facts.tsx` gains the seven-pair form of the `card-cols` look.
- `src/app/globals.css` gains one custom variant for the five-column list's container width. Inside each finished stock row, the facts list spans four value columns instead of three.
- Traces to AC-0002 to AC-0008 and AC-0018.

Owned by: T2

### Behavior & rules

- The label is "Location". The value is the location's name, or "No location yet" when the lot has none.
- A location name breaks anywhere inside a long word, so a 40-letter name with no space wraps inside its cell instead of widening it. Lbs, dates, and the batch number keep their present formatting through `format.ts`.
- Traces to AC-0002, AC-0003, AC-0005, AC-0008, and AC-0011.

Owned by: T2

### Failure, edge cases & resilience

- A refused read of `locations` or `v_lot_locations` throws from `getLotLocations`, the page's render fails, and `src/app/trace/error.tsx` shows "Trace" and "Couldn't load this page.", as a refused `getLotTrace` read does today.
- A lot trace for a number that matches no lot never calls `getLotLocations`.
- Traces to AC-0013.

Owned by: T1, T2

### Quality attributes (NFRs)

- Speed: two more requests per lot trace, run in parallel after `getLotTrace`. The `locations` read returns at most one row, and the `v_lot_locations` read at most one row for the lot plus one for each finished lot the trace already lists.
- Layout: from 1024 px the lot section is the viewport less the side menu (15rem) and the main area's side padding (1.75rem each side), 296 px at the default text size and 370 px at 20 px. At 1280 px that is 61.5rem at the default size and 45.5rem at 20 px, so a switch near 39rem keeps AC-0006's table. At 1024 px and 20 px text it is 32.7rem, so the list shows as cards once a location is loaded, where today it is a table; AC-0008 and AC-0009 check the fit in whichever look shows. Under 1024 px the main area is at most 36rem wide less 1rem of padding each side, so from 576 px the section is 34rem: a table with four columns and cards with five, which is why AC-0001 checks 600 px.
- Layout and access checks reuse `checkPageState` from `test/e2e/a11y.ts` and the width, text-size, and sideways-scroll helpers the browser suite already has; which file they are imported from is `implementation-discovered`.

Owned by: T2

## Tasks

### T1: The lot trace read gives the ids, and the location read gives each lot's latest location or throws

**Depends on:** none
**Touches:** `src/lib/trace.ts`, `test/db.ts`, `test/trace-locations.test.ts`

**Tests:** (TDD in Vitest against the local stack, seeded through the operations; the AC-0014 case is the goal-based regression check Testing Strategy names, not TDD)
- A new file, `test/trace-locations.test.ts`, seeded as Constraints says.
- `getLotTrace` on the sale fixture returns lot B's `lots.id` as `lot.id`, and each finished stock item's `finished_goods.id`, read with SQL.
- With no row in `locations`, `getLotLocations` reports that no location is loaded.
- With Cooler A and Freezer loaded, after lot B moves to Cooler A and then to Freezer, and batch 1's finished lot moves to Cooler A, `getLotLocations` gives lot B "Freezer", batch 1's finished lot "Cooler A", and batch 2's finished lot none, each equal to `v_lot_locations` read with SQL.
- With select on `v_lot_locations`, and then on `locations`, revoked from `authenticated`, `getLotLocations` rejects with a message that starts `getLotLocations failed:`; each grant is restored after its case.
- AC-0014 (a regression check that passes before the change too): with a location loaded and lot B moved, the text of Ask's answer for the `lot_sales` query on lot B, read with both grants, equals the text read with select on `locations` and `v_lot_locations` revoked from `authenticated`. The grants are restored after the case.

**Done when:** `test/trace-locations.test.ts`, `test/sales-data.test.ts`, `test/corrections-data.test.ts`, and `test/ask-answers.test.ts` pass, `npm run typecheck` passes, and the full run for the folder's stack passes (`AGENTS.md` hard rule 6).

### T2: Trace shows the Location fact and the Location column

**Depends on:** T1
**Touches:** `src/app/trace/page.tsx`, `src/app/trace/lot-trace.tsx`, `src/app/facts.tsx`, `src/app/globals.css`, `test/e2e/trace-locations.spec.ts`

**Tests:** (Visual / manual QA exercised by the browser suite, in a new file, `test/e2e/trace-locations.spec.ts`, seeded through the operations as `test/e2e/trace.spec.ts` seeds)
- AC-0001: on the sale fixture with no row in `locations`, lot B's trace has no element with the text "Location" or "No location yet", and at 600 px and the default text size `expectTable` passes on the finished stock list with the four header names. `test/e2e/trace.spec.ts` and `test/e2e/look-floor-pages.spec.ts` also pass unchanged.
- AC-0002 and AC-0003: the lot's facts' `dt` list ends "Raw on hand", "Location", with the value read against the criterion's moves; a second case leaves lot B unmoved with a location loaded and reads "No location yet".
- AC-0004: a lot with lbs left is moved to Cooler A, then set to 0 lbs with `adjust_lot`, and another is moved to Cooler A, then voided with `void_receipt`; each trace's facts' `dt` list ends with "Raw on hand".
- AC-0005: the finished stock rows are read with the same row reader `test/e2e/trace.spec.ts` uses (each item's `h4` text, then each fact's text) and compared with the criterion's two rows, and each item's `dt` list reads "Product", "Made", "Lbs on hand", "Location".
- AC-0006: at 1280 px and the default text size, `expectTable` from `test/e2e/look-checks.ts` passes on the finished stock list with the five header names.
- AC-0007: every lot and finished lot holding stock is moved to Cooler A; the sale trace of a recorded sale and the raw lot finder's list for RAW-TOM have no element with the text "Location", "No location yet", or "Cooler A".
- AC-0008 and AC-0009: at each width and text size, each location value is measured against its nearest ancestor that has a box (computed display other than `contents`): no overflow (`scrollWidth` not above `clientWidth`), inside that ancestor, and not clipped; and the page does not scroll sideways.
- AC-0018: at 1280 px and the default text size, in AC-0008's case (its moves seeded), the facts' pairs sit in three columns (three distinct left edges), and each value element passes AC-0008's measure inside the card. Twice more, with no row in `locations` and with lot B emptied by `adjust_lot` while a location is loaded, the pairs' boxes put Raw product, Received, and Cost per lb left to right on one row (one top edge), and Vendor, Weight received, and Raw on hand left to right on the row below.
- AC-0010 and AC-0011: in AC-0008's case (its moves seeded), the `TEXT_SPACING` overrides are copied from `test/e2e/stock-by-lot.spec.ts`, where they are a module-local const, and added as a style tag. The narrowest table width is found by stepping the viewport down one pixel at a time from where the header line shows until it hides. At that width and at 1280 px, each table value lies inside its own cell, and no run of digits, commas, and points spans more than one line box.
- AC-0012: `checkPageState` on lot B's trace with the AC-0005 seed and lot B moved.
- AC-0013: select on `v_lot_locations`, and in a second case on `locations`, is revoked from `authenticated`, each case once with no row in `locations` and once with a location loaded, lot B's trace is opened, the heading "Trace" and the text "Couldn't load this page." show, the lot's facts do not, and the grant is restored in a `finally`.

**Done when:** `test/e2e/trace-locations.spec.ts`, `test/e2e/trace.spec.ts`, and `test/e2e/look-floor-pages.spec.ts` pass.

### T3: The durable docs describe what shipped

**Depends on:** T2
**Touches:** `SYSTEM-SPEC.md`, `docs/architecture/overview.md`, `docs/specs/trace-lot-location/notes/verification-ledger.md`

**Tests:**
- Goal-based: each row of the spec's Durable Outputs table holds its expected evidence, read against the code.

**Done when:** the verification ledger records that read, row by row.

### T4: The full suite and the diff read are recorded

**Depends on:** T3
**Touches:** `docs/specs/trace-lot-location/notes/verification-ledger.md`

**Tests:** (goal-based checks for AC-0015, AC-0016, and AC-0017)
- AC-0015: the full run for the build folder's stack, after the folder check.
- AC-0016: `git diff --name-status main...HEAD -- supabase/migrations/` and `git status --short supabase/migrations/` print nothing.
- AC-0017: `git diff main...HEAD -- test/` and `git status --short test/`, each change to an existing test file shown to add a test and change no existing expectation.

**Done when:** the verification ledger records each result with its date.

## Rollout

- **Delivery:** one app build, with no migration. Rollback is the previous build. Nothing stored changes.
- **Infrastructure:** none.
- **External-system integration:** none.
- **Deployment sequencing:** the build reads `v_lot_locations`, so it reaches a stack only after the lot-locations migration has. On the hosted project, that is the order lot-locations' own Today reads already need, applied with the owner's approval.

## Risks

- An amendment to lot-locations that changes `v_lot_locations`, `move_lot`, or its test reset before it merges changes this plan's seeds and reads. The spec's Assumptions name it.
- At 1024 px with the text at 20 px, loading the first location turns the finished stock list from a table into cards. It stays whole and readable, and AC-0008 checks it.

## Changelog

<!--
Approvals, and nothing else. Each approval is one entry, with a real date and
the approver's own handle:

- YYYY-MM-DD: spec approved by <handle>
- YYYY-MM-DD: plan approved by <handle>
-->

- 2026-12-07: spec approved by meat-ops-69 (the coordinating session, on the owner's delegation)
- 2026-12-07: plan approved by meat-ops-69 (the coordinating session, on the owner's delegation)
