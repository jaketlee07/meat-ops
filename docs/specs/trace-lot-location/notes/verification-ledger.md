# Verification ledger: trace-lot-location

Base: `main` at `cb43764`. The spec depends on lot-locations, approved at `aa101a6` on `feat/lot-locations` and not yet merged.

## Layout check, before the spec (2026-12-07)

- A read of `src/app/trace/lot-trace.tsx` and `src/app/globals.css` on `main`: the finished stock list's container is a direct child of the lot section, its four column minimums total 27rem, and with its three gaps and side padding it needs about 30.1rem against its 31rem switch.
- With the overview's lot section width (the viewport less 296 px), that container is 61.5rem at 1280 px and the default text size, so a five-column switch near 39rem keeps AC-0006's table. The plan's Quality attributes give the other widths.

## Spec-stage reviews, round 1 (2026-12-07)

- Raw reports are in the ignored `.context/reviews/969e689b-6079-4ab0-aaac-a5368a6e2570/` in the main folder: `1-shaping-reviewer-raw.md` (3 Medium, 5 Low, 3 advisory) and `1-adversarial-reviewer-raw.md` (5 Concerns, 7 Nits). The reviews were parked from 2026-12-07 08:10 UTC for PR #74's rebase and resumed after it.
- Every finding was accepted against the code at `cb43764`, so none went to adjudication. Several were raised by both reviewers.

| Finding | Repair |
| --- | --- |
| The lot's facts card holds exactly six pairs where the section is lot-wide (shaping 1, adversarial 4) | New AC-0018: three columns, Location after the six, every value whole; six facts keep two rows of three. T2 touches `src/app/facts.tsx`, with a design line for the seven-pair form. |
| The AC-0005 test never reads the `dt` labels (shaping 2, adversarial 2) | T2 checks each item's `dt` list ends "Lbs on hand", "Location". |
| "Reads as a table" had no observable, and the test read only the header (shaping 3, adversarial 1) | The criteria's preamble defines it as `expectTable` checks it, and T2 runs `expectTable` with five names at 1280 px. |
| Nothing proved the four-column list and its 31rem switch while no location is loaded (adversarial 3) | AC-0001 adds a four-name table at 600 px, a width only the 31rem switch keeps as a table. |
| `Risk triggers: none` despite the dependent task chain (adversarial 5) | `multi-feature`, as the trigger's wording fires on dependent tasks. |
| AC-0013's test did not say whether a location is loaded (shaping 4) | Each refusal runs with and without a location loaded. |
| T3 writes the ledger but did not touch it (shaping 5, adversarial 12) | T3 touches the ledger. |
| AC-0014 cannot fail first, so it is not TDD (shaping 6) | Testing Strategy calls it a goal-based regression check. |
| AC-0010 copied the WCAG values (shaping 7) | It cites `TEXT_SPACING` in `test/e2e/stock-by-lot.spec.ts`. |
| Durable Outputs missed two lasting facts (shaping 8) | The `src/app/` row's evidence names the four-column look kept beside the five-column variant, and the `test/e2e/` row's `look-checks.ts` list stays true. |
| AC-0007 checked labels, not names (adversarial 6) | AC-0007 and its test also refuse the location's name. |
| Widths at 20 px text were wrong (adversarial 7) | The plan gives 370 px less at 20 px: 45.5rem at 1280 px and 32.7rem at 1024 px. |
| The speed line counted one request and two reads (shaping advisory, adversarial 8) | Two requests in parallel, with their row bounds. |
| `getLotTrace` already selects the lot's id (shaping advisory, adversarial 9) | The plan says only its result and the `finished_goods` select change. |
| The plan described loading a test location two ways (adversarial 10) | Constraints names the lot-locations helper, which inserts through `pg`. |
| T1 had no full run after changing `src/lib/` (adversarial 11) | T1's Done when adds `test/ask-answers.test.ts` and the full run. |
| The Outcome said Trace "works" exactly as before (shaping advisory) | It says Trace "looks" exactly as before. |

## Spec-stage reviews, round 2 (2026-12-07)

- A delta round on the round 1 repairs, judged on the current text, since no round 1 snapshot was kept. Raw reports: `2-shaping-reviewer-raw.md` (16 of 17 repairs resolved; 1 Medium, 3 Low) and `2-adversarial-reviewer-raw.md` (2 Concerns, 3 Nits), in the same folder. The round 2 subject is kept in `round2-subject/` there. Every finding was accepted, so none went to adjudication.

| Finding | Repair |
| --- | --- |
| AC-0018 kept only the six facts' shape, so a build could reorder them on every lot trace (shaping 1, adversarial 1) | AC-0018 pins today's places: Raw product, Received, Cost per lb on the first row and Vendor, Weight received, Raw on hand on the second, whether or not a location is loaded. T2 checks the places by box with no location loaded and for an emptied lot, and the Approach names that check. |
| "Read as the six facts and then Location" repeated AC-0002 (shaping 2) | Removed. AC-0002 owns the order. |
| "AC-0008's location loaded" did not put the long name on lot B (shaping 3, adversarial 3) | AC-0018 and AC-0010 say "In AC-0008's case", and T2 seeds AC-0008's moves for both. |
| AC-0010 said "still shows as a table", which the preamble does not define (shaping 4) | It names the width where the list's header line shows. |
| The `test/e2e/` row's `look-checks.ts` import list is already incomplete, so "stays true" could not hold (adversarial 2) | The Durable Outputs evidence and the plan's map ask for the list made whole: every importing file and what it imports, the new suite included. At `cb43764` seven files import from it. |
| T1 labelled the AC-0014 case TDD (adversarial 4) | T1's Tests header names AC-0014 as the goal-based regression check. |
| What Changes left out `src/app/facts.tsx` (adversarial 5, advisory) | Added. |

## Spec-stage reviews, round 3 (2026-12-07)

- A delta round on the round 2 diff (`round3-delta-spec.md.diff` and `round3-delta-plan.md.diff`, with the subject in `round3-subject/`). Raw reports: `3-shaping-reviewer-raw.md` (all 7 round 2 repairs resolved; 2 Low) and `3-adversarial-reviewer-raw.md` (2 Nits), in the same folder. Both raised the same two findings, and both were accepted.

| Finding | Repair |
| --- | --- |
| AC-0018's second and third sentences lost the 1280 px scope, and "a lot's facts" also covers a sale trace's raw lot blocks (shaping 1, adversarial 1) | One subject and one scope: "a lot trace's facts", with "There," carrying 1280 px and the default text size into the other two sentences. |
| AC-0011's "that table" no longer pointed to anything in AC-0010 (shaping 2, adversarial 2) | "in that list". |

## Spec-stage reviews, round 4 (2026-12-07)

- A delta round on the two-line round 3 diff (`round4-delta-spec.md.diff`, with the subject in `round4-subject/`). `4-shaping-reviewer-raw.md`: Clean, both repairs resolved. `4-adversarial-reviewer-raw.md`: its clean sentinel, with no finding.
- Finding trend over four rounds: shaping 8, 4, 2, 0; adversarial 12, 5, 2, 0. Every finding was accepted and repaired, so none went to adjudication.

## Deletion pass (2026-12-07)

- Review added these criteria and plan items:
  - AC-0018, the lot facts' layout with and without Location.
  - The criteria preamble's "reads as a table" definition, and AC-0001's 600 px table check.
  - The location-name check in AC-0007, and both location states in AC-0013's test.
  - `src/app/facts.tsx` in T2, the ledger in T3, and T1's full run.
  - `Risk triggers: multi-feature`.
  - The `test/e2e/` row's `look-checks.ts` import list made whole.
- Each traces to a defect a reviewer showed against the code at `cb43764`, or to a rule in `AGENTS.md`. None touches a non-goal: recording a move, move history, who moved a lot, a field at entry, recall notices, or a location on a sale's trace or in the raw lot finder. Nothing was cut.

## Approval (2026-12-07)

- The coordinating session (meat-ops-69) approved the spec and plan on 2026-12-07 on the owner's delegation, with defaults 1 to 3 of the approval request (`multi-feature`, the `look-checks.ts` import list made whole, cards at 1024 px with 20 px text), after checking the hashes spec `16de908b`, plan `d4da53b0`, ledger `b7adab3c`, and intent `254fb77f`.

## Build (2026-12-07, `../meat-ops-trace-lot-location` on stack B)

### Rebase onto `13fc454`

- At meat-ops-69's word, `feat/trace-lot-location` (`6b1631a`, from `35c81e4`) was rebased onto `origin/main` at `13fc454`, after #74, #77, #78, #79 (lot-locations, `f90a27d`), and #80 merged. The one conflict was main's stub `docs/product/intents/trace-lot-location.md` from lot-locations. The approved intent was kept, so its hash is still `254fb77f`. The spec, plan, and ledger hashes were unchanged after the rebase.
- Every file and line the spec and plan cite was read again at `13fc454`. No criterion's meaning changes, so no amendment was needed:
  - Of the cited code, `src/app/facts.tsx`, `src/app/trace/`, `src/lib/trace.ts`, `src/lib/ask-answers.ts`, `test/e2e/look-checks.ts`, `test/e2e/stock-by-lot.spec.ts`, `test/e2e/a11y.ts`, `test/e2e/trace.spec.ts`, and the other cited tests are byte for byte as at `cb43764`. `src/app/globals.css` changed only its print rule, and `src/app/page-header.tsx` only gained the `banner` option. Trace still passes `fullWidth`.
  - `v_lot_locations` (`20261207080951_lot_moves.sql`) gives `kind`, `stock_id`, `location_id`, and `location` for each lot's latest move. It is `security_invoker`, with select for `authenticated` and `service_role`, and it keeps a row for an emptied or voided lot. `void_receipt` does not refuse a moved lot. Today treats a location as loaded when `locations` has a row (`placed` in `src/app/home/stock-by-lot.tsx`).
  - The plan's `implementation-discovered` helpers are `insertLocation(name)` in `test/db.ts`, which inserts through `pg`, and `moveCall(kind, stockId, locationId)`. The test reset truncates `lot_moves` and `locations`.
  - The lot-locations spec changed since `aa101a6` only by ticking its 47 criteria and moving to Shipped, so the spec's Assumption on it is settled and was removed.
  - `adjust.spec.ts` (#77) is an eighth file importing from `test/e2e/look-checks.ts`. T3's import list covers it.
- Stack B: `supabase/.env` copies `supabase/stack-b.env`. After the folder check, a guarded `npm run db:reset:stack-b` rebuilt stack B from this folder's 23 migrations, through `20261207081358_location_stock.sql`. `.env` points at port 55321.

### Reviewers

- Full mode, from `Risk triggers: multi-feature`. adversarial-reviewer always runs. frontend-reviewer runs because the diff's main output is page markup and CSS. quality-engineer runs because the approval named the full roster.
- security-reviewer is not selected. No grant, policy, auth path, secret, or input check changes. The new reads run as the signed-in operator through the page's own client, under `v_lot_locations`' and `locations`' existing operator-only access, and a location name is rendered as text.

### T1: the location read

- `test/trace-locations.test.ts` passed alone, 6 of 6, and with `sales-data`, `corrections-data`, and `ask-answers`, 58 of 58.
- Full run on stack B after the folder check, `E2E_PORT=3200 npm test`, with T1's changes: Vitest 1,322 passed in 71 files, and the browser suite 1,388 passed in 15.0 min.

### T2: locations on Trace

- First run of `test/e2e/trace-locations.spec.ts`: 20 passed and 2 failed. At 390 px the page scrolled sideways with the 40-letter name: 434 px of 390 at 16 px text and 527 px at 20 px text (AC-0008, AC-0009). The seven-pair form's one-column grid sized its track to the name. `grid-cols-1` now holds that track to the card, so the name wraps inside its value.
- After that fix, `trace-locations.spec.ts`, `trace.spec.ts`, and `look-floor-pages.spec.ts` passed together, 160 of 160, in 1.0 min.
- Captures for frontend-reviewer are in the ignored `.context/trace-impl/captures/`: 25 full-page shots, each with a box file. They show the 40-letter name, "Cooler A", and no location loaded at 390, 600, 1024, and 1280 px at 16 px and 20 px text, and an emptied lot with a location loaded at 1280 px. A temporary spec made them and was deleted after the run.
- Read of the captures: at 1280 px the six facts keep their two rows and Location takes row 3, column 1, and the five-column table wraps the long name inside its column. At 1024 px with 20 px text the located list is cards, while the four-column list with nothing loaded is still a table. At 390 px each list stacks and every value wraps inside its card.

### T3: the durable docs, row by row

- Views (`SYSTEM-SPEC.md` §4): the `v_lot_locations` entry now says a raw lot's trace on Trace reads it. In the code, `getLotLocations` in `src/lib/trace.ts` reads the view, and `src/app/trace/page.tsx` calls it only for a lot trace.
- Screens (overview, `src/app/` row): the row names the Location fact after "Raw on hand" for a lot with lbs left and none for a lot with no lbs left, the seven-pair places, the Location column with the `tstock-located` variant at 38.5rem beside the four-column look and its 31rem `tstock-table` switch, and no location text while `locations` holds no row. This matches `lot-trace.tsx` (`located` from `locations.loaded`, and `remainingLbs > 0`), `CARD_COLS_SEVEN` in `facts.tsx`, and `globals.css`.
- Data layer (overview, `src/lib/` row): the row names `getLotLocations` beside `getLotTrace`, and says Ask's lot answer reads `getLotTrace` alone. `getLotLocations` appears in `src/` only in `trace.ts` and `trace/page.tsx`.
- Suites (overview, `test/` and `test/e2e/` rows): the rows name `trace-locations.test.ts` and `trace-locations.spec.ts`. The `look-checks.ts` list now names all nine importing files and what each imports, which matches a search for imports from `./look-checks` under `test/e2e/`. The old list named three files. It now adds `adjust.spec.ts`, `list-search-page.ts`, `list-search.spec.ts`, `look-polish-forms.spec.ts`, `production-crew.spec.ts`, and the new suite.
- Decision record: the `src/app/` row states the 2026-12-07 choices as current behavior. These are a raw lot's trace only, no Location for a lot with no lbs left, no location text with none loaded, and the words "Location" and "No location yet".
- Delivery coordination: checked at the finish with the navigator's record query.

### Implementation review, round 1

- Raw reports are in the ignored `.context/reviews/trace-lot-location-build/` in this folder: `1-post-gates-adversarial-reviewer-raw.md` (1 Concern, 3 Nits), `1-post-gates-quality-engineer-raw.md` (3 Concerns, 1 Nit), and `1-post-gates-frontend-reviewer-raw.md` (1 Nit).
- Every finding was accepted against the code, so none went to adjudication.

| Finding | Repair |
| --- | --- |
| T4's reads named a local `main` that is 13 PRs behind (adversarial 1) | T4 reads from `origin/main`, the branch's real base. |
| The plan's Risks line cited a removed Assumption (adversarial 2) | The line is gone: lot-locations merged before this build. |
| Vitest titles named screen criteria they do not check (adversarial 3) | The read tests name no criterion; AC-0014 keeps its ID. |
| With a location loaded, an empty finished stock list lost its card from 31rem to 39.25rem (adversarial 4) | The list takes the located look only when it has items. A new browser test checks the empty list's white card at 600 px. |
| The value checks never compared a value with the boxes that clip it (quality 1) | One measure checks each value against every ancestor box up to the section. A probe proved it: with the located switch set to 31rem, the 1024 px, 20 px text case failed on those boxes. |
| The located form copied the four-column form by hand (quality 2) | The shared classes are written once in `STOCK_BASE`. The four-column classes are unchanged, as a diff of the `tstock-table:` classes against `HEAD` shows. |
| The located cards had no card or figure check (quality 3) | New tests run `expectCards` at 390 and 600 px and `expectEitherFits` at 1024 px with 20 px text, with a location loaded. |
| The width walk had no floor (quality 4) | It stops at 320 px and asserts that the table turns off above 320 px and shows below 1280 px. |
| "Lbs on hand" and Location ran together (frontend 1) | Location and its header name get a 0.75rem inset, and `tstock-located` moves to 39.25rem. The overview says so. |

- After the repairs: typecheck passes; `trace-locations.test.ts` with `ask-answers.test.ts` passed 33 of 33; and `trace-locations.spec.ts`, `trace.spec.ts`, and `look-floor-pages.spec.ts` passed 164 of 164 in 1.0 min.

### Implementation review, round 2

- Raw reports are in the same folder: `2-post-gates-adversarial-reviewer-raw.md` (1 Concern, 1 Nit), `2-post-gates-quality-engineer-raw.md` (1 Concern, 1 Nit), and `2-post-gates-frontend-reviewer-raw.md` (1 Nit).
- Every finding was accepted against the code, so none went to adjudication. Round 2 is the last review round. Each repair is the fix its reviewer stated, and the runs below cover it.

| Finding | Repair |
| --- | --- |
| The overview's `look-checks.ts` list missed round 1's new imports (adversarial 1, quality 1) | The list matches the imports of all nine files, checked against a map of every import from `./look-checks` under `test/e2e/`. |
| T3's read no longer matched the repaired code (adversarial 2) | "T3, read again" below records the read against the repaired code and rows. |
| The located form's empty-list classes could never render (quality 2) | The empty sentence has one class set, `STOCK_EMPTY`, the four-column classes unchanged. |
| The 0.75rem added to the switch went to Product, not to Location (frontend 1) | Location's track is `minmax(8.75rem,1fr)`, so at 39.25rem its text keeps 8rem after the inset. |

- After the repairs: typecheck passes; the `tstock-table:` classes in `lot-trace.tsx` match `HEAD`; and `trace-locations.spec.ts`, `trace.spec.ts`, and `look-floor-pages.spec.ts` passed 164 of 164 in 1.0 min.

### T3, read again after the review repairs

- Views (`SYSTEM-SPEC.md` §4): unchanged. The `v_lot_locations` entry says a raw lot's trace on Trace reads it, and `getLotLocations` is its only reader in `src/`.
- Screens (overview, `src/app/` row): the row names the Location fact and the seven-pair places as before. It says the finished stock list has the Location column only with a location loaded and stock on hand, set 0.75rem clear of the lbs, switching at 39.25rem (`tstock-located`), and keeps the four columns and 31rem otherwise. This matches `lot-trace.tsx` (`located && finishedStock.length > 0`, the `minmax(8.75rem,1fr)` track, and the `pl-3` inset) and `globals.css` (39.25rem). At 39.25rem the widths it gives still hold: a table from 1024 px at 16 px text (45.5rem), at 1280 px with 20 px text (45.5rem), and cards at 1024 px with 20 px text (32.7rem).
- Data layer (overview, `src/lib/` row): unchanged, and `src/lib/` did not change in either round.
- Suites (overview, `test/` and `test/e2e/` rows): both new suites are named, and the `look-checks.ts` list now matches the import map for all nine files.
- Decision record: unchanged.

### T4: the full run and the diff reads (2026-12-07)

- AC-0015: after the folder check, `E2E_PORT=3200 npm test` on stack B passed on the final tree. Vitest passed 1,322 of 1,322 in 71 files, and the browser suite 1,412 of 1,412 in 15.6 min.
- AC-0016: the reads use `origin/main` (`e4fc303`), whose merge base with this branch is `13fc454`. `git diff --name-status origin/main...HEAD -- supabase/migrations/` and `git status --short supabase/migrations/` print nothing.
- AC-0017: `git diff --name-status origin/main...HEAD -- test/` prints nothing. `git status --short test/` shows `test/global-setup.ts` changed and the two new suites, `test/trace-locations.test.ts` and `test/e2e/trace-locations.spec.ts`. `global-setup.ts` gains 7 lines: one loop that grants select on `locations` and `v_lot_locations` back to `authenticated` only when it is missing. It adds no expectation and changes none. No other existing test file changed.

### Finish (2026-12-07)

- The 18 criteria are ticked, the spec is Shipped, and the plan is Done.
- `lint-spec-status.py` is clean (2 of 34 specs changed against `origin/main`). `lint-graph-pointers.py --base-ref origin/main` finds 0 violations in 2 artifacts. `lint-priority-field.py` passes. `dispatch.py --captured` shows nothing active, ready, or blocked.
- The navigator's record query for `intent:trace-lot-location` places `spec:trace-lot-location` under it as a direct delivery, with no delivery diagnostic.

## Close-out (2026-12-07)

PR #82 merged at 2026-12-07T19:03:13Z (13:03 in America/Chicago) as `23d45f0`. Each Durable Outputs row was read against `main` at `23d45f0`:

- Views: the `v_lot_locations` entry in `SYSTEM-SPEC.md` §4 says a raw lot's trace on Trace reads it. In `src/`, `getLotLocations` in `src/lib/trace.ts` reads it, and only `src/app/trace/page.tsx` calls that read.
- Screens: the overview's `src/app/` row names the Location fact after "Raw on hand" for a lot with lbs left and none for a lot with no lbs left, the seven-pair places, the Location column with a location loaded and stock on hand, its 0.75rem inset and the 39.25rem `tstock-located` switch, the four-column look and 31rem switch kept otherwise, and no location text while `locations` holds no row. That matches `src/app/trace/lot-trace.tsx`, `CARD_COLS_SEVEN` in `src/app/facts.tsx`, and `src/app/globals.css`.
- Data layer: the `src/lib/` row names `getLotLocations` beside `getLotTrace`, and says Ask's lot answer reads `getLotTrace` alone.
- Test suites: the `test/` row names `trace-locations.test.ts`, and the `test/e2e/` row names `trace-locations.spec.ts`. Its `look-checks.ts` list names all nine importing files and what each imports.
- Decision record: the intent's Decomposition decisions hold the 2026-12-07 choices, and the overview's `src/app/` row states them as current behavior. The row also holds the two build calls the coordinating session (meat-ops-69) confirmed on 2026-12-07: an empty finished stock list keeps the four-column look, and the Location column has its inset and the 39.25rem switch.
- Delivery coordination: the navigator's record query shows `spec:trace-lot-location` under `intent:trace-lot-location` with no delivery diagnostic.

The open Assumptions have homes. The missing experience-design pack is a tooling gap that leaves no product fact to keep. How many finished lots one raw lot feeds stays unknown until the real data loads. The intent's De-risk names that unknown, and the browser suite checks the list's layout with long names at every width.

What the reviews set aside: nothing. Every finding from the four spec-stage rounds and the two implementation rounds was repaired, the shaping advisories were resolved, and no finding went to adjudication. No run in the build had a flaky failure: the two failures in T2's first run were defects, repaired. So there is no review-nits intent.

The intent is Fulfilled with its closure record. Its mock recall stays open in De-risk, and the parent `warehouse-locations` stays Draft while `lot-location-at-entry` builds. `docs/lifecycle/trace-lot-location.json` enrols the spec as `cool-30-days`, review on 2027-01-06.

The build folder `../meat-ops-trace-lot-location` stays until 2027-01-06. Its ignored `.context/reviews/trace-lot-location-build/` and `.context/trace-impl/` hold the review reports and captures this ledger cites. It goes at the day-30 review. The spec-stage reports stay in the main folder's `.context/reviews/969e689b-6079-4ab0-aaac-a5368a6e2570/`.
