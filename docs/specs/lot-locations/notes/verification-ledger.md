# Verification ledger: lot-locations

Base: `main` at `44597c5`, the merge of PR #72 (stock-by-batch).

## Lock-order probe, before the spec (2026-12-07)

- A throwaway Vitest file on stack B, the tree of `44597c5`, held each of `produce_batch`, `record_sale`, `adjust_lot`, `correct_receipt`, and `reverse_batch` open on the sale fixture's lots and ran a draft `move_lot` against it, in both orders, reading `pg_locks` while the waiter waited. The file was deleted after the run, and the folder's `git status` was clean.
- Result: no cycle. `design.md` section 4 gives the table and the argument, and AC-0015 and AC-0016 write the order as criteria.

## Spec-stage reviews, before approval (2026-12-07)

- Reports live in the ignored `.context/reviews/0ab325a5-979b-4cce-a5ff-b382c4360ff6/` in the main folder. Each round's disposition file names every finding and its repair.
- `security-reviewer` (round 1, the security pass the coordinating session asked for): 1 Concern and 2 Nits, all refuted by adjudication. Nothing changed.
- `shaping-reviewer`: 8, then 4, then 2, then Clean (round 4). Round 4's one note on a plan pointer was repaired with its own wording.
- `adversarial-reviewer`: 12 sustained of 14 after adjudication, then 3, then 4, then 1 Nit (round 4). Every sustained finding was repaired. Rounds 2 to 4 were accepted in full, so none went to adjudication. Round 2's three findings repeated shaping's, and round 4's Nit was the same plan pointer as shaping's note. That one-line plan repair was not read again.
- Two round 3 runs ended on a server error (HTTP 529) before reporting; both were run again on the same snapshot.
- The alignment lint (`lint-contract-item-alignment.py --no-since`) reports 0 findings, and spec, plan, and design hold 0 em dashes.
- The coordinating session (meat-ops-69) approved the spec, plan, and design on 2026-12-07 on the owner's delegation, with every default the approval request listed, after checking the hashes spec `ab9e1dcd`, plan `eca09d9c`, design `55c367af`, and ledger `eb47f297`.

## Baseline, before the build (2026-12-07)

- Build base: `origin/main` at `cb43764` (PRs #71 and #73 merged), branch `feat/lot-locations`, folder `../meat-ops-lot-locations` on stack B. The drift from `44597c5` is additive: sale-invoice's `business_details` joins the access suite's master-data lists and the reset list in `test/db.ts`. No criterion changes.
- Stack B rebuilt from this folder's migrations with `npm run db:reset:stack-b` (last migration `20261207044510_sale_invoice.sql`).
- `E2E_PORT=3200 npm test`: Vitest 63 files, 1,190 tests pass in 34 s; Playwright 1,321 pass in 13.5 min. The first run's browser suite did not start: the Next.js 16 build stopped once with its security-upgrade notice (`SecurityFatalError`). The same command passed on the second run. `next upgrade` was not run.

## Build (2026-12-07)

- Rebase: onto `origin/main` at `35c81e4` (PR #77 lot-count-and-write-off, and the close-outs #75 and #76), with no conflict. Between `cb43764` and `35c81e4` nothing changed under `supabase/`, in `src/lib/database.types.ts`, `test/access.test.ts`, or `test/db.ts`, so stack B's schema and the generated types stayed as built. This spec's migrations still sort after PR #74's `20261207064920`.
- T1, the tables, the view, and `move_lot`: `npm run typecheck` passes. `npx vitest run test/access.test.ts test/lot-moves.test.ts`: 32 passed. `npm run test:costing`: 46 passed.
- T2, the location columns and `v_location_stock`: `npx vitest run test/location-stock.test.ts test/stock-lots.test.ts test/access.test.ts test/lot-moves.test.ts`: 52 passed, `test/stock-lots.test.ts` unchanged.
- T3, `listLocations` and `listLocationStock`: the same files with the read cases: 53 passed.
- T4, `moveLot`, `decideMove`, and the action: `npx vitest run test/move-lot.test.ts test/failures.test.ts`: 26 passed.
- T5, the screen: `npm run typecheck` passes. `npx vitest run test/home-reads.test.ts`: 27 passed. `E2E_PORT=3200 npm run test:e2e -- test/e2e/lot-locations.spec.ts test/e2e/stock-by-lot.spec.ts`: 29 passed in 17.4 s, `test/e2e/stock-by-lot.spec.ts` unchanged. The Move dialog's select has the fixed id `move-location`, because the page-state walk names a control by its id and a generated id changes between builds.
- T6, the docs: `SYSTEM-SPEC.md` §4 (`locations`, `lot_moves`, the two new views, and `v_stock_lots`'s location columns), §5 (the ninth operation, the lock paragraph, and "Move a lot"), and §11; `docs/architecture/overview.md`'s opening paragraph, the `supabase/migrations/`, `src/lib/`, `src/app/`, `test/`, and `test/e2e/` rows, the Access model, and the Write path. The `lot_moves` paragraph's history query ran on stack B inside a rolled-back transaction and returned the moves with the test operator's email.
- AC-0043: pass. `git diff --stat 35c81e4 -- supabase/` is empty; the only new migrations are `20261207080951_lot_moves.sql` and `20261207081358_location_stock.sql`, and the only function they create is the new `move_lot`. No function that exists on `main` is replaced, altered, or dropped.
- AC-0044: pass. Since `35c81e4`, tracked and untracked, the existing test files changed are `test/access.test.ts` and `test/home-reads.test.ts`, each only as AC-0044 lists: `locations` in `MASTER_TABLES`, the insert order, and the payloads, with a per-round suffix on the rename because names are unique ignoring case; the fixture's move to "Shelf A" and `move_lot`'s arguments; and the two new reads with the count "eight" made "ten" in the checker message, its assertions, two titles, and the pages it builds. `test/db.ts`, a helper, gains `moveCall`, `insertLocation`, `move_lot`'s parameter types, and the two tables in the reset list.
- AC-0045, first run, on the first shape of `v_lot_locations` (one `distinct on` over every move): right before the seed, the folder check listed only `/Users/jakelee/Developer/meat-ops-stock-reports`, which has no `supabase/.env` and so uses stack A; the stack B guard passed. A scratch Vitest file, copied in as `test/zz-timing.test.ts` and deleted in the same command, ran `npx vitest run test/zz-timing.test.ts`. It reset the data, set up three made-up locations, and in one operator transaction received 1,000 one-lb RAW-TOM lots and moved each to all three in turn: SQL read 1,000 `v_stock_lots` rows, 3,000 `lot_moves` rows, 1,000 `v_lot_locations` rows, and 1 `v_location_stock` row. It then signed in as the operator and ran `listStockLots` and `listLocationStock` 5 times, timing each request to the two views from sent to body read with a `fetch` wrapper installed before the client was made. Every run read 1,000 lines and 1 location row with no error. Medians: 14.5 ms and 14.2 ms for the two `v_stock_lots` pages, 11.5 ms for `v_location_stock`, every request under 19 ms. The review below found that this shape grows with the whole move history; the final run is under "Review round 1".
- Lints: `lint-spec-status.py --root .` clean; `lint-graph-pointers.py --root . --base-ref 35c81e4` 0 violations in 8 artifacts; `lint-priority-field.py --root .` clean; `lint-contract-item-alignment.py --no-since` reports no finding for lot-locations (its failing findings are in older specs). Spec, plan, design, and the changed code and tests hold 0 em dashes.
- `npm run audit`: 1 moderate finding, `next` 16.4.2 (seven Next.js advisories, among them GHSA-pc58-hwjq-p385), with a fix available. The same version is on `main`, so this branch neither adds nor changes it. The browser suite's build also stops on alternate runs with the Next.js security-upgrade notice (`SecurityFatalError`) and passes on the rerun. A dependency upgrade is outside this spec; it goes to the coordinating session as its own follow-on, and `next upgrade` was not run.
- Full suite on the build before the review fixes, `/private/tmp/claude-501/s/755008002586/scratchpad/ll/full-run.sh` (the guard, then `E2E_PORT=3200 npm test`, run again once when the build stops on the Next.js notice): the first build stopped on the notice; the second run passed. Vitest 68 files, 1,290 tests in 45 s; Playwright 1,359 passed in 15.4 min.

## Review round 1, implementation (2026-12-07)

The four reviewers read the build diff against `68aece0` (19 files, the generated types left out) with the spec, plan, design, and this ledger, read-only, with no test run. Their complete reports are in the ignored `.context/reviews/impl-20261207-0237/` in the build folder.

- `security-reviewer` (access-control, injection, and exceptional-conditions depth, with a STRIDE and LINDDUN pass): Clean. Its Not checked notes name the absent SAST and secret scanners, the live catalog and the hosted project (read from source only), and two classes settled at the spec stage.
- `frontend-reviewer`: 1 Concern, 1 Nit. Both sustained and fixed.
  - Concern 1, a second Move press with "Choose a location." already showing moved no focus, because the error was held as a string. Fixed: `move-area.tsx` holds it as an object, as the status line and the repo's other dialogs do. `test/e2e/lot-locations.spec.ts` AC-0035 now presses Move a second time from the button and expects focus on the select.
  - Nit 2, a result that arrived after Chromium closed the dialog on a second Escape left the focus-to-status flag set, so the next Cancel or Escape skipped the focus return. Fixed: `settle` sets the flag and closes only an open dialog. New browser test, "AC-0034: after a move ends with the dialog already closed by the browser...": a held stock lock, two Escapes mid-move, then a dialog opened without focusing its button and closed with Escape.
- `adversarial-reviewer`: 2 Nits. Both sustained and fixed. Nit 1 is frontend's Nit 2. Nit 2: the overview and SYSTEM-SPEC §5 said a finished-lot move queues behind every operation on its product, but it does not wait behind `produce_batch`. Both now name the operations it waits behind (`record_sale`, `void_sale`, `correct_receipt`, `reverse_batch`), matching design.md's probe table. The overview first gave the wrong reason, that `produce_batch` takes no lock on the `products` row; round 2 corrected it.
- `quality-engineer` (with the persistent-state checks of state-and-idempotency and drift-and-rollback): 3 Concerns, 3 Nits. All sustained and fixed.
  - Concern 1, the access suite's anon and non-operator rename of `locations` could pass on a unique-name error. New test in `test/lot-moves.test.ts`, "AC-0005: a non-operator's and anon's rename of one location is refused by access, not by the unique name": a one-row rename, with the operator's same call as the control. The existing access test is unchanged (AC-0044).
  - Concern 2, no test told `move_seq` from `moved_at`. New test in `test/lot-moves.test.ts`: five moves of one lot in one operator transaction share one `moved_at`, and `v_lot_locations` and each next move's `from_location_id` follow `move_seq`.
  - Concern 3, every Today read and every move sorted the whole move history. A projected history confirmed it: 25,000 emptied lots with 4 moves each, written directly as postgres, under AC-0045's 1,000 live lots with 3 moves each, 103,000 moves in all (about 20 lots a day for 5 years, a made-up projection). The two `v_stock_lots` pages took medians of 129.6 ms and 123.9 ms and `v_location_stock` 109.7 ms, over AC-0045's 100 ms bar; a move took 9.9 ms. Fixed: `v_lot_locations` is one branch per kind, each picking on its own id column, so a filter on kind and id reaches `lot_moves_lot` or `lot_moves_finished_goods`; `v_stock_lots` reads each row's location through a lateral lookup in `v_lot_locations` limited to one row. `v_lot_locations` stays the one place the latest move is chosen. A rolled-back probe on the 103,000-move data showed the three views' rows unchanged (`except all` both ways: 0 rows each) and the database time falling from 47 to 69 ms to 2.5 to 3.5 ms, with one backward index scan of `lot_moves_lot` per live lot. The plan's two Design bullets for the views now say this.
  - Nit 4, the `listLocations` tie case could not fail. The stand-in now hands the tie over out of id order.
  - Nit 5, no totals line checked name order ignoring case. New browser test, "AC-0030: a group's totals run in name order ignoring letter case", with "bay 3" set up and moved to after "Cooler A".
  - Nit 6, design.md section 5's rollback named only the destructive migration. It now says the previous build stays compatible with both migrations, so redeploying it is the first rollback, and dropping the tables is the last resort that loses every move.
- Each new test fails without its fix:
  - Stack B with `v_lot_locations` ordered by `moved_at` and `byName` without its id rule: the one-transaction test and the tie test failed.
  - With both of `locations`' select and update policies opened to every signed-in user, the one-row rename test failed with "a non-operator's rename changes no row". With only the update policy opened, the select policy still hides the row, so no rename happens.
  - With the string field error, the unguarded close, and a case-sensitive totals order, the three browser tests failed, the focus-return test on its focus check.
  - Stack B was rebuilt with `npm run db:reset:stack-b` after the live changes; the policies and view read back as the migrations write them, and `gen:types` matched the saved file.
- After the fixes: `npm run db:reset:stack-b`, then `npm run gen:types`: the view types lost only `v_lot_locations`' inferred link to `locations` (nothing embeds it). `npm run typecheck` passes. `npx vitest run` on the lot moves, location stock, stock lots, access, move-lot, home reads, and costing files: 113 passed. Both browser files: 31 passed in 22.4 s.
- AC-0045, final run on the reshaped views, the same script and command: pass. Every run read 1,000 lines and 1 location row with no error.
  - `v_stock_lots`, rows 0 to 499: median 38.9 ms, range 23.3 to 49.5 ms.
  - `v_stock_lots`, rows 500 to 999: median 33.6 ms, range 20.4 to 41.0 ms.
  - `v_location_stock`: median 16.1 ms, range 9.6 to 30.1 ms.
- The projected history, rerun on the reshaped views with the same seed (`test/zz-history.test.ts`, copied in and deleted in the same command): every request under 100 ms. `v_stock_lots` medians 26.5 ms (range 16.5 to 60.9) and 23.8 ms (range 22.8 to 83.9), `v_location_stock` 13.3 ms (range 9.5 to 36.6), `move_lot` 7.6 ms (range 6.0 to 11.5). The highest figure in each range is the first run after the seed. A one-lot lookup in `v_lot_locations` is one backward index scan, 0.12 ms. At AC-0045's size the request times are higher than the first shape's run (medians 38.9 ms against 14.5 ms); no database time was taken at that size for either shape, so this ledger names no cause for the difference. Both runs pass AC-0045.
- Full suite on the round 1 fixes, `/private/tmp/claude-501/s/755008002586/scratchpad/ll/full-run-2.sh` (the guard, then `E2E_PORT=3200 npm test`, run again once when the build stops on the Next.js notice): the first build stopped on the notice; the second run passed. Vitest 68 files, 1,292 tests; Playwright 1,361 passed in 14.9 min.

## Review round 2, delta (2026-12-07)

The four reviewers read the changes since round 1 (`.context/reviews/impl-20261207-0237/round-2-delta.txt`, a diff of the round 1 and round 2 patches) and the current build diff, read-only, with no test run. Their complete reports are `2-*-raw.md` in the same folder.

- `security-reviewer`: Clean. Its Not checked notes name the live catalog (read from the migrations and the tests that assert `security_invoker` and the grants), the absent SAST and secret scanners, and the parts of the build unchanged since round 1.
- `frontend-reviewer`: Clean. Its Not checked notes say the round 2 changes touch no markup, class, or layout, so round 1's rendered-page review still applies.
- `adversarial-reviewer`: 2 Nits. Both sustained and fixed.
  - Nit 1, the overview said `produce_batch` takes no lock on the `products` row. Its foreign-key checks take a key-share lock on it. Fixed: the sentence now says that lock is the one `FOR NO KEY UPDATE` does not block.
  - Nit 2, the AC-0030 totals test's two locations were also in lbs order, so a totals line sorted by lbs passed, and one with no sort passed about half the time. Fixed: four locations, "Cooler A" 400 lbs, "bay 3" 700 lbs, "Dock" 500 lbs, and "annex" 300 lbs, set up and moved to in that order. Name order with case counting, lbs order, and set-up order each give a different line, and one order of the four random ids in 24 gives the expected one.
- `quality-engineer`: 2 Concerns, 1 Nit. All sustained and fixed.
  - Concern 1, no test moved a finished lot twice, so the finished branch of `v_lot_locations` could stop following `move_seq` unnoticed. Fixed: the AC-0020 one-transaction test moves lot B and batch 2's finished lot along the same five-step path in one transaction, then checks each one's moves, its `v_lot_locations` row, and the next move's start.
  - Concern 2, no committed test would notice a view edit that brings back a read of the whole move history. Fixed: new test in `test/lot-moves.test.ts`, "AC-0045: Stock by lot's reads and a one-lot location lookup read only the moves of the lots they look up". It moves the two live lots twice each, then makes 30 newer moves on ten lots counted to 0 lbs. With sequential scans off, it reads `EXPLAIN ANALYZE` row counts on `lot_moves`, summed over loops. `v_stock_lots` and `v_location_stock` may read no more moves than the live lots own. The lookup `move_lot` runs may read only that lot's 2 moves. It counts rows, not time.
  - Nit 3, this ledger named the per-row lookups as the cause of AC-0045's higher request times with no database time to show it. Fixed: the final AC-0045 bullet states the difference and names no cause.
- The new one-transaction test first failed on lot B's next-move check. The test's own `movesOf` helper sorted by its text copy of `move_seq`, so with 10 or more moves "10" sorted before "9". The helper now sorts by the table's number column. The engine was right.
- Each round 2 test fails without its fix:
  - Stack B with the finished branch ordered by `move_seq` ascending: the one-transaction test failed when `move_lot` refused the fourth move ("Batch ... is already recorded at Cooler A").
  - Stack B with round 1's single view shape: the reads test failed, "v_stock_lots: expected 63 to be less than or equal to 4". Its first version, which made the history before the live lots' moves, passed on that shape: the planner walked `lot_moves_move_seq_unique` newest first and met the live lots' moves at once. The history now comes after them, as newer moves pile up on a lot that sits.
  - Totals sorted by lbs: the AC-0030 test received "annex: 300 lbs, Cooler A: 400 lbs, Dock: 500 lbs, bay 3: 700 lbs". Name order with case counting: it received "Cooler A: 400 lbs, Dock: 500 lbs, annex: 300 lbs, bay 3: 700 lbs".
  - Afterwards `npm run db:reset:stack-b` rebuilt stack B; the view read back with `security_invoker=true` and no single-shape pick. The two source files matched their saved copies.
- After the fixes: `npm run typecheck` passes. The lot moves and location stock files: 34 passed. `test/e2e/lot-locations.spec.ts`: 20 passed in 16.3 s.

## Review round 3, delta (2026-12-07)

The adversarial reviewer and the quality engineer, whose round 2 findings changed the build, read the changes since round 2 (`.context/reviews/impl-20261207-0237/round-3-delta.txt`) and the current diff, read-only, with no test run. The round 2 changes touch no trust boundary and no shipped markup, style, or script, so the security reviewer's and the frontend reviewer's round 2 Clean reports still cover the build. Complete reports: `3-*-raw.md`.

- `adversarial-reviewer`: 3 Nits. All sustained and fixed.
  - Nit 1, this ledger's round 1 bullet still gave the overview's first, wrong reason for `produce_batch`. Fixed: the bullet says the reason was wrong and round 2 corrected it.
  - Nit 2, `movesRead`'s comment said sequential scans are off so a full read shows as rows read, which a sequential scan already shows. Fixed: it says the setting stops the planner from choosing a full scan of a test's few rows when the index works.
  - Nit 3, the reads test was titled as AC-0045's proof but times nothing. Fixed: it is titled "guard for AC-0045's reads: ...", and plan.md T2 and T7 name it a guard beside the timed run (round 4 moved it from T1 to T2, whose migration it reads).
- `quality-engineer`: 1 Concern, 2 Nits. All sustained and fixed.
  - Concern 1, every history move was a raw lot's, so a finished-side read of every finished move stayed under the bound. Fixed: the history adds five batches whose finished lots are each moved three times and then reversed, after the live finished lot's moves. The test checks the counts exactly: 4 moves of the two live lots, 30 of emptied raw lots, 15 of reversed finished lots.
  - Nit 2, the plans were costed from statistics an earlier test left. Fixed: `movesRead` analyzes `lot_moves`, `lots`, `finished_goods`, and `locations` inside its rolled-back transaction before it reads the plan.
  - Nit 3, Postgres 17 rounds each scan's rows per loop, so the total is exact only when every loop reads the same count. Fixed: the comment says so, and the test keeps one live lot of each kind, so each lookup runs once.
- The guard fails on each wrong shape, each applied live to stack B after `npm run db:reset:stack-b`:
  - Round 1's single view shape: "v_stock_lots: expected 93 to be less than or equal to 4".
  - `v_stock_lots` with the finished lookup's `limit 1` removed: "expected 18 to be less than or equal to 4".
  - The finished branch picking on `coalesce(finished_goods_id, lot_id)`, which its index cannot reach: "expected 18 to be less than or equal to 4".
  - Afterwards `npm run db:reset:stack-b` rebuilt stack B. `v_lot_locations` read back with two `move_seq DESC` picks and no `COALESCE`, and `v_stock_lots` with two `LIMIT 1` lookups.
- After the fixes: `npm run typecheck` passes. The lot moves and location stock files ran five times in a row: 34 passed each time.

## Review round 4, delta (2026-12-07)

The adversarial reviewer and the quality engineer read the changes since round 3 (`.context/reviews/impl-20261207-0237/round-4-delta.txt`), read-only, with no test run. Complete reports: `4-*-raw.md`.

- `adversarial-reviewer`: 1 Nit, sustained and fixed. The guard sat under plan T1, which runs before T2's migration makes the views it reads. Fixed: it is listed under T2, whose Touches and Done when now name `test/lot-moves.test.ts`, and T7's line names T2.
- `quality-engineer`: 1 Nit, sustained and fixed. The guard's produce and receive calls went to `idOf` unchecked, so a refusal showed as a bad id. Fixed: each is checked with its own error text, as the reversal is. With the produce call asking for 999,999 lbs, the guard failed with "produce_batch: shortfall, only 1000.000 lbs raw available on or before 2026-10-08, need 999999"; the file was then restored from its saved copy.
- After the fixes: `npm run typecheck` passes; the lot moves and location stock files: 34 passed.

## Review round 5, delta (2026-12-07)

The adversarial reviewer and the quality engineer read the changes since round 4 (`.context/reviews/impl-20261207-0237/round-5-delta.txt`), read-only, with no test run. Both: Clean. With the security reviewer's and the frontend reviewer's round 2 Clean reports, which the later rounds' test, plan, and ledger changes do not reach, every review of the build is current and clean. No finding was disputed, so none went to adjudication.

## Final full run 1 and the refresh gap (2026-12-07)

- Full suite with spec Shipped and plan Done, `/private/tmp/claude-501/s/755008002586/scratchpad/ll/full-run-3.sh`: Vitest 68 files, 1,293 passed; Playwright 1 failed, 1,360 passed in 17.8 min. The failure: "AC-0034: after a move ends with the dialog already closed by the browser, Escape on the next dialog returns focus to its button". It stopped at `toBeHidden`: Escape left the next dialog open. The same test had passed in every run of its file alone.
- Cause, probed: the Move area's one dialog serves every line, and its guards read the move's transition `pending` flag. The transition stays pending until Today's refresh after the move lands, which can come well after the move's result. A scratch copy of the browser file (`test/e2e/zz-lag.spec.ts`, copied in and deleted in the same command) held `lock table public.sales in access exclusive mode`, which Today reads and a move does not, through a move. The status line read "Lot ... moved to Freezer." while the refresh waited; the next line's dialog then showed "Saving…", and after Escape it was still open. Slowing the page's own CPU sixfold and twentyfold (8 runs each) never showed "Saving…" on the next dialog, so the gap comes from the refresh, not from the page.
- Fix, `src/app/move/move-area.tsx`: every guard (Move, Cancel, Escape) reads `sentRef`, which is set exactly while a move is on its way; "Saving…" and the disabled look come from a `saving` state that clears with the result. Nothing reads `pending`.
- New browser test, "AC-0034: it shows no Saving…, and Escape closes it and returns focus to its button" (describe "a dialog opened while Today still refreshes after a move"). It holds the same table lock through a move, waits until a query is seen blocked on it in `pg_stat_activity`, opens the next line's dialog, and presses Escape. On the old Move area it failed: "Saving…" count 1, expected 0. Both browser files with the fix: 32 passed in 21.6 s.
- The per-row dialogs elsewhere (adjust, correct, void, reverse) each have their own transition, so opening another row's dialog does not meet this gap.

## Review round 6, delta (2026-12-07)

The frontend reviewer, the adversarial reviewer, and the quality engineer read the refresh-gap fix (`.context/reviews/impl-20261207-0237/round-6-delta.txt`), read-only, with no test run. The fix crosses no trust boundary, so the security reviewer's round 2 Clean report still covers the build. Complete reports: `6-*-raw.md`.

- `frontend-reviewer`: 1 Concern, 1 Nit.
  - Concern 1, sustained and fixed. If the refresh lands while a dialog opened from "Needs a location" is open, it removes the opening button, and closing sent focus to the page body. Fixed: `closed()` focuses the opener only when it is still in the page, then the same lot's other Move button in the section, then the status line. Round 7 changed that last step to the section's heading; plan.md's Behavior and rules bullet gives the order as round 7 left it, ending at the heading. New test, "AC-0034: when the refresh removes the button that opened it, Escape sends focus to that lot's other Move button".
  - Nit 2, disputed and refuted by `finding-adjudicator` (`6-adjudication-frontend-nit-2.md`). A dialog reopened for the just-moved lot during the gap shows the lot as the page loaded it. AC-0037 makes the dialog work from the page's data, with the engine's refusal and "Reload to see the latest stock." as the answer to out-of-date data; no criterion asks it to follow this session's own move before the refresh lands. `move_lot` reads the location after its locks, so the data stays right. The proposed client record would go wrong once another session moved the lot back. No change.
- `adversarial-reviewer`: 1 Concern, 2 Nits. All sustained.
  - Concern 1, AC-0042 was checked while the last full run on the build had failed. Resolved by the final full run below, on the exact tree that is committed.
  - Nit 2, plan.md said the dialog copies `correct-dialog.tsx`'s pending guard. Fixed: the plan says its guard is a flag set from send to result, and why.
  - Nit 3, the ledger named an unprobed question about the per-row dialogs. Fixed: the sentence is gone, and the question goes to the coordinating session as a possible follow-on.
- `quality-engineer`: 1 Concern, 2 Nits. All sustained and fixed.
  - Concern 1, the gap test pinned only Escape and "Saving…". Fixed: the test is now titled "AC-0034: it shows no Saving… and no disabled button, and Escape and Cancel each close it and return focus to its button", replacing the title in the section above, and it also checks that Cancel and Move carry no `aria-disabled` and that Cancel closes the dialog and returns focus. A new test, "AC-0036: its Move is taken: Saving… shows, and the move's status line follows once the refresh lands", presses Move in the gap and checks the status line and the move count.
  - Nit 2, the hold helper did not name the local stack's 8-second limit. Fixed: its comment names it (`statement_timeout=8s` on `authenticated`; `statement_timeout=8s` and `lock_timeout=8s` on `authenticator`, read from `pg_roles` on stack B).
  - Nit 3, the area kept a transition whose `pending` flag nothing may read. Fixed: the area keeps no transition; Next.js already runs each server action call in its own (`node_modules/next/dist/client/sequential-call-server.js`).
- Each round 6 test fails without its fix. Four copies of `move-area.tsx`, each with one guard broken, ran the refresh-gap tests:
  - The Move guard reading `pending`: the Move test failed ("Saving…" `toBeVisible`).
  - The Cancel guard reading `pending`: the Escape and Cancel test failed at `toBeHidden` after Cancel.
  - The disabled look from `pending`: the same test failed at `not.toHaveAttribute`.
  - The old `closed()`: the removed-opener test failed at `toBeFocused`.
  - Each run's other 4 tests passed. The fixed file was then restored from its saved copy.
- After the fixes: `npm run typecheck` passes. Both browser files: 34 passed in 21.5 s. The refresh-gap tests repeated five times: 17 passed.

## Review round 7, delta (2026-12-07)

The frontend reviewer, the adversarial reviewer, and the quality engineer read the changes since round 6 (`.context/reviews/impl-20261207-0237/round-7-delta.txt`), read-only, with no test run. Complete reports: `7-*-raw.md`.

- `quality-engineer`: Clean.
- `adversarial-reviewer`: 2 Nits, sustained and fixed. Nit 1: plan.md's Behavior and rules bullet now gives the focus order on Cancel and Escape. Nit 2: the round 6 entry above now names the gap test's current title.
- `frontend-reviewer`: 2 Nits.
  - Nit 1, disputed and refuted by `finding-adjudicator` (`7-adjudication-frontend-nit-1.md`). A refresh that lands just after the dialog closes can remove the button focus went back to. AC-0034 asks for focus on the opener at close, which holds in that case. No criterion asks the area to recover focus from a later re-render, and the proposed focus tracking would not cover the case `closed()` handles. No change.
  - Nit 2, sustained and fixed. The last fallback focused the status line, which is empty while a dialog is open. Fixed: the "Stock by lot" heading takes `tabIndex={-1}`, and `MoveArea` takes its id and focuses it last. New test, "AC-0034: when the refresh removes every Move button of the lot, Escape sends focus to the section's heading". It holds `public.alerts`, which Today's first step writes, so the refresh reads the stock only after the hold. During the hold, another session counts lot B to 0 lbs. With the status line back as the last fallback, the test failed at `toBeFocused`; the fixed file was then restored from its saved copy.
- Full suite on the round 6 tree, `/private/tmp/claude-501/s/755008002586/scratchpad/ll/full-run-4.sh` (the guard, then `E2E_PORT=3200 npm test`, run again once when the build stops on the Next.js notice): the first build stopped on the notice; the second run passed. Vitest 68 files, 1,293 passed; Playwright 1,364 passed in 14.2 min. That includes the AC-0034 test that failed in final full run 1.
- After the round 7 fixes: `npm run typecheck` passes. Both browser files: 35 passed in 17.7 s. The refresh-gap tests repeated five times: 22 passed.

## Review round 8, delta (2026-12-07)

The frontend reviewer, the adversarial reviewer, and the quality engineer read the changes since round 7 (`.context/reviews/impl-20261207-0237/round-8-delta.txt`), read-only, with no test run. Complete reports: `8-*-raw.md`.

- `quality-engineer`: Clean.
- `frontend-reviewer`: Clean. Its Not checked notes name an older case outside this change: a refresh that leaves no lot in the section while a dialog is open removes the Move area and its dialog, so focus falls to the page body. It goes to the coordinating session as a possible follow-on.
- `adversarial-reviewer`: 1 Nit, sustained and fixed. The round 6 entry stated a focus order ending at the status line as the plan's; it now says round 7 changed that step to the section's heading, as plan.md gives it.
- Round 9: the adversarial reviewer read the fixed round 6 line and this section against plan.md, `closed()`, and the round 8 reports: Clean. Every review of the build is current and clean: security (round 2), frontend and quality (round 8), adversarial (round 9). Two disputed findings went to adjudication; both were refuted.

## Final full run (2026-12-07)

- AC-0042: pass. Right before the run, the folder check listed only this folder's stack B work, and the stack B guard passed. `/private/tmp/claude-501/s/755008002586/scratchpad/ll/full-run-5.sh` ran the guard, then `E2E_PORT=3200 npm test`, and ran again once when the build stopped on the Next.js notice; the first build stopped on the notice, and the second run passed. Vitest 68 files, 1,293 passed; Playwright 1,365 passed in 14.9 min. The run's tree is the committed tree: a hash over every changed and new file but this ledger read `3b8ca9204fd2` when the run started and again after it ended.

## Rebase onto 034ab13 (2026-12-07)

- Rebase: onto `origin/main` at `034ab13` (PR #74 stock-reports, and the close-out #78). The four commits before it are kept as the local branch `backup/lot-locations-pre-rebase` (`c59cdb1`). `git range-diff` shows the spec commit and the app commit unchanged.
- Files both sides changed, each keeping both sides:
  - `test/db.ts`: one conflict, joined by hand. `PARAM_TYPES` keeps #74's `p_from` and `p_to` beside `p_kind`, `p_stock_id`, and `p_location_id`.
  - `test/access.test.ts` and `src/lib/database.types.ts`: git merged them with no conflict.
  - `SYSTEM-SPEC.md` and `docs/architecture/overview.md`: merged word by word against the old base. Their word changes against `034ab13` equal this branch's word changes against `35c81e4`, so nothing of #74's is lost. Where both inserted at one point in the overview's `test/` row, #74's report suites come first. In the `supabase/migrations/` row, the cost-paid report comes before the lot locations, in migration order.
- `test/access.test.ts`, `test/home-reads.test.ts`, and `test/db.ts` change the same lines against `034ab13` as they did against `35c81e4`.
- #74's migration creates only `raw_cost_report`, and its `test/global-setup.ts` heal only grants it back, so neither touches a lot-locations object.
- Stack B: after the folder check and the guard, `npm run db:reset:stack-b` applied the migrations ending `20261207064920`, `20261207080951`, `20261207081358`. `npm run gen:types` made no change. `npm run typecheck` passes.
- AC-0043: pass, read from `034ab13`. `git diff 034ab13 HEAD -- supabase/` adds only `20261207080951_lot_moves.sql` and `20261207081358_location_stock.sql`. The only function they create is `move_lot`, and they replace, alter, or drop no function on `main`.
- AC-0044: pass, read from `034ab13`. The existing test files changed are `test/access.test.ts`, `test/home-reads.test.ts`, and the helper `test/db.ts`, with the same changed lines as the AC-0044 entry under "Build" records.
- Lints: `lint-spec-status.py` clean; `lint-graph-pointers.py --base-ref 034ab13` 0 violations in 8 artifacts; `lint-priority-field.py` clean; `lint-contract-item-alignment.py --no-since --verbose` no finding for lot-locations. The changed files hold 0 em dashes.
- Under an agent, Next.js 16.4.2's `next build` stops on every other run with its security-upgrade notice (`SecurityFatalError`). The run script reruns once when it does. `next upgrade` was not run; the upgrade is the follow-on of the Draft intent `docs/product/intents/next-advisory-upgrade.md`.
- AC-0042, full suite on `825d3ef`: pass. Right before the run, the folder check listed no folder running tests or the app, and the stack B guard passed. `/private/tmp/claude-501/s/755008002586/scratchpad/ll/full-run-6.sh` (the guard, then `E2E_PORT=3200 npm test`, run again once when the build stops on the notice): the first build stopped on the notice; the second run passed. Vitest 70 files, 1,316 passed; Playwright 1,388 passed in 14.3 min. The tree was clean at `825d3ef` before and after the run.
- Review of the rebase: the adversarial reviewer read the range-diff and the five overlap files (`.context/reviews/impl-20261207-0237/rebase-*`). 1 Concern, sustained and fixed: the ledger still described the tree before the rebase. This entry records the rebase, the re-read of AC-0043 and AC-0044, the lints, and the full run on the rebased tree. Round 2 (`rebase-2-adversarial-reviewer-raw.md`): 2 Nits on this entry, both sustained and fixed. The overlap list now holds only the five files both sides changed, and the upgrade line cites the Draft intent as the follow-on, not as an owner decision. Round 3 (`rebase-3-adversarial-reviewer-raw.md`): Clean.

## Close-out (2026-12-07)

PR #79 merged at 2026-12-07T17:36:40Z (11:36 in America/Chicago) as `f90a27d`. Each Durable Outputs row was read against `main` at `13fc454`:

- The schema and views: `SYSTEM-SPEC.md` §4 has `locations` under "Reference and catalog" and `lot_moves` under "Inventory and cost state", each with its columns and rules. Its views list has `v_lot_locations`, `v_location_stock`, and `v_stock_lots` with `location_id` and `location`. That matches `supabase/migrations/20261207080951_lot_moves.sql` and `20261207081358_location_stock.sql`.
- The engine and its boundary: §5 names the move as a ninth operation that changes no lbs and no cost. Its "Move a lot" entry gives the refusals in AC-0013's order and the three checks after the lock, and the lock paragraph gives the move's lock for a raw lot and for a finished lot. §5's opening and §11 list `lot_moves` among the tables written only through operations.
- The database and access: the overview's opening paragraph counts nine database functions that change the ledger. The Access model puts `locations` with the master data and `lot_moves` with the ledger tables, and lists the two views. Its `lot_moves` paragraph gives the grants. The Write path names `move_lot` and its lock, and the `supabase/migrations/` row names the lot locations.
- The screens and data layer: the `src/app/` row names each line's Location and Move button, each group's lbs by location, the "Needs a location" list, and the dialog in `src/app/move/`. The `src/lib/` row names `listLocations`, `listLocationStock`, and `moveLot`. The `test/` row names `lot-moves.test.ts`, `location-stock.test.ts`, and `move-lot.test.ts`, and the `test/e2e/` row names `lot-locations.spec.ts`.
- Maintainer procedure: the master-data paragraph says the developer loads and renames the real locations through the admin tooling, as vendors are loaded, never deletes one, and keeps real place names out of git. The `lot_moves` paragraph's history query is word for word `design.md` section 6's. It ran on stack B during the build (T6, under "Build"). It was not run again at close-out, because both local stacks now belong to other builds.
- Decision record: each choice is current behavior in its home. One table for moves, with each lot's location read through a view, is in §4. The layout and the dialog are in the `src/app/` row. The refusals are in §5. "No screen shows who moved a lot" is in the `lot_moves` paragraph. The access model is in the Access model.
- Delivery coordination: the navigator's record query shows `spec:lot-locations` under `intent:lot-locations` with no delivery diagnostic.

The open Assumptions have homes:
- The defaulted name limits, the empty-list rule, and the texts are the code's and its tests'.
- The hosted push is covered by `hosted-real-data-load`, the overview's "The hosted project", and the intent's closure record, which names both migrations.
- The missing experience-design pack is a tooling gap that leaves no product fact to keep.
- How long "Needs a location" grows before the first moves is a question for real use, which the intent's spot check reads.
- The intent's Delivery questions now point to where each was settled.

What the reviews set aside, and the coordinating session's (meat-ops-69) choices on the owner's delegation, 2026-12-07:

- Five items went to a new Draft intent, `docs/product/intents/lot-locations-review-nits.md`, for the next review-nits clean-up:
  - the per-row dialogs during a refresh, probe first (review round 6, Nit 3);
  - beside it, the Move dialog reopened for the lot just moved during the refresh (review round 6, frontend Nit 2, refuted on authority);
  - an emptied Stock by lot removing an open Move dialog (review round 8, the frontend reviewer's Not checked notes);
  - beside it, a refresh removing a Move button after its dialog closed or one reached by Tab (review round 7, frontend Nit 1, refuted on authority);
  - the AC-0036 refresh-gap test's title, which claims an order the test does not pin (the round 7 frontend reviewer's Not checked notes).
- The spec-stage security Concern 1, refuted on authority: renaming a location changes where every lot at it appears to sit and how every past move reads, and keeps no record of the old name. It is the vendors pattern the design chose. `SYSTEM-SPEC.md` §4's `locations` entry now says so, so the accepted risk has a home that does not cool.
- The `npm run audit` finding is already in `docs/product/intents/next-advisory-upgrade.md` (Draft), which holds the seven Next.js advisories. Its Boundary now also says that under an agent, Next.js 16.4.2 stops every other `next build` until the upgrade lands.

The intent is Fulfilled with its closure record. Its validation hook and the by-hand check stay open in the intent. `docs/lifecycle/lot-locations.json` enrols the spec as `cool-30-days`, review on 2027-01-06.

The build folder `../meat-ops-lot-locations` and the local branch `backup/lot-locations-pre-rebase` stay until 2027-01-06. The folder's ignored `.context/reviews/impl-20261207-0237/` holds the implementation review reports this ledger cites. The spec-stage reports are in the main folder's ignored `.context/reviews/0ab325a5-979b-4cce-a5ff-b382c4360ff6/`. Both go at the day-30 review.
