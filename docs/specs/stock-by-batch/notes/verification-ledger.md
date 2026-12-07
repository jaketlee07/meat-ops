# Verification ledger: stock-by-batch

Execution evidence for `docs/specs/stock-by-batch/`, in the order observed. Build folder: the `feat/stock-by-batch` worktree. Every name and figure in the tests and probes is made up.

## Spec-stage reviews, before approval (2026-12-06)

- Reports live in the ignored `.context/reviews/c008cee9-78df-4537-96bb-72441cff5109/`, copied from the main folder. Each round's disposition file names every finding and its repair.
- `shaping-reviewer`: 11, then 5, then 2, then Clean (round 4). A round 5 read of the one added plan line (Constraints, the shared-stack rule) found 1 Low, wrong owner for the other folder's rebuild, repaired with the reviewer's own fix wording and not read again.
- `adversarial-reviewer`, adjudicated: 9, then 4, then 1, then 1 sustained, all repaired. Round 3's second finding was refuted as over-broad.
- The owner approved the spec and plan on 2026-12-06 in chat, after seeing the trend and the one unreviewed line.

## Baseline, before any change (2026-12-06)

- Base: `feat/stock-by-batch` at `01c4b0f`, on `origin/main` (`4ec980b`, the PR #69 merge). `check-base-freshness.py` reported `ok`. `dispatch.py --start docs/specs/stock-by-batch/spec.md` returned `start`.
- `npm ci --ignore-scripts`: pass.
- Stack: none yet. Stack A holds sale-invoice's migration and stack B holds labor-cost-per-batch's. The coordinating session hands over stack A once the sale-invoice PR is open and green. Until then no `supabase` command, type generation, test run, or reset runs from this folder.

## Pre-execution security review (2026-12-06)

- `security-reviewer`, spec-stage secure-design mode, with the `access-control` checklist inlined: the Clean sentinel with a `## Not checked` footer (live database behavior, the later hosted push, rendering, read cost, dependencies). Raw report: `.context/reviews/3e8c7c1d-2f72-4e46-9fdb-5308e3965356/1-pre-execute-security-reviewer-raw.md`.
- `finding-adjudicator` over the footer: the Clean sentinel. Each footer item is outside what the spec stage settles: AC-0007, AC-0029, AC-0030, AC-0008, and AC-0009 already state the access rule as criteria.
- Spec status set to `Implementing` and plan status to `Executing` before the first code edit.

## Work done before a stack (2026-12-06)

- T1 tests written in `test/stock-lots.test.ts` (AC-0001 to AC-0009, AC-0028 to AC-0030); `PARAM_TYPES` in `test/db.ts` gained `p_lot_number` and `p_batch_number`. Their red run waits for the stack. The migration is drafted outside the tree, so the guarded rebuild cannot apply it before the red run.
- T2 tests written (AC-0010 to AC-0012 in `test/stock-lots.test.ts`, the `v_stock_lots` entry in `RELATIONS_AND_READS`). `listStockLots` is drafted outside the tree until T1's types exist and T2's red run is seen.
- `readAllPages` now takes a key reader and a label. Its two callers and the three AC-0135 cases pass `sale_item_id` and "sale lines". This keeps the existing behavior; the AC-0135 cases and the lot and batch trace tests pin it once the stack is up.
- `npm run typecheck`: pass after the `readAllPages` change. After the T2 tests it fails only on the missing `listStockLots` export (3 errors in `test/home-reads.test.ts` and `test/stock-lots.test.ts`), T2's expected red until the read lands.

## T1 and T2 on stack B (2026-12-06)

- Stack B handed over by the coordinating session after labor-cost-per-batch's PR #70 opened. `cp supabase/stack-b.env supabase/.env`, `supabase start`. Folder check: no other folder running on stack B. `npm run db:reset:stack-b`: pass. Afterwards stack B held none of `labor_rate`, `business_details`, or `v_stock_lots`. `.env` made from the stack.
- Red, `npx vitest run test/stock-lots.test.ts`: 15 failed. Seven failed on `relation "public.v_stock_lots" does not exist`, the role reads on `PGRST205` (no such relation), the catalog checks on empty grants and options, and AC-0010 to AC-0012 on `listStockLots is not a function`.
- `supabase migration new stock_lots` made `20261207044052_stock_lots.sql`. `supabase migration up` applied it, and `npm run gen:types` added only `v_stock_lots` (17 lines).
- Green for T1: 12 passed, 3 failed (the T2 read, not yet written).
- T2: `listStockLots` added to `src/lib/home.ts`. `npm run typecheck`: pass. `npx vitest run test/stock-lots.test.ts test/home-reads.test.ts test/sales-data.test.ts`: 54 passed in 3 files, including the three AC-0135 `readAllPages` cases and the trace tests that pin the sale-line callers.
- Mutation check of the draw-order tests, each a swapped-in view on stack B, then the real view restored (`security_invoker=true` confirmed):
  - Ranked before dropping emptied rows: AC-0004 failed.
  - Ranked by entry order alone: both AC-0028 tests failed.
  - Ranked by date, then id: both AC-0028 tests failed.
- After the restore, `test/stock-lots.test.ts` ran again: see the line below.
- `npx vitest run test/stock-lots.test.ts` after the restore: Tests 15 passed (15).

## Rebase onto main (2026-12-06)

- The coordinating session merged labor-cost-per-batch into main as 8520bfb and asked for a rebase. `git rebase origin/main`: one conflict besides the types, `PARAM_TYPES` in `test/db.ts`. Main's `p_rate`, `p_crew_size`, and `p_crew_hours` and this branch's `p_lot_number` and `p_batch_number` were all kept. `src/lib/database.types.ts` was taken from main, not merged by hand.
- Folder check, then `npm run db:reset:stack-b`: pass. `npm run gen:types` added only `v_stock_lots` (17 lines) to main's types. `npm run typecheck`: pass. `npx vitest run test/stock-lots.test.ts test/home-reads.test.ts test/sales-data.test.ts test/access.test.ts`: 65 passed, 1 failed, the AC-0036 page check, red because the page now awaits eight reads. T3's AC-0013 change below fixes it.

## T3 (2026-12-06)

- AC-0013: `test/home-reads.test.ts` lists `listStockLots` among Today's reads. Its source-check tests now name AC-0013 and AC-0036, build pages of eight reads, and assert the message "the elements are not the eight reads, once each". `npx vitest run test/home-reads.test.ts`: 25 passed.
- AC-0014: `SECTIONS` in `test/e2e/home-page.ts` gains "Stock by lot" as its fifth entry. The section-order test in `test/e2e/home.spec.ts` is now titled "AC-0014, AC-0030: the five sections run in order ...".
- `test/e2e/stock-by-lot.spec.ts` covers AC-0015 to AC-0023, AC-0027, AC-0031, and AC-0032 in 13 tests. `E2E_PORT=3200 npm run test:e2e -- test/e2e/stock-by-lot.spec.ts test/e2e/home.spec.ts`: 41 passed (20.8 s).
- Each `next build` here first stops with the Next.js 16.4.2 `SecurityFatalError` upgrade notice, and the next build passes. Browser runs were repeated once after that stop. No upgrade was run.
- A throwaway probe, deleted after use, measured the section at each look: its content box was 59.4rem at 1280 px and 69.4rem at 1440 px with the default text size (the table look), and 43.4rem at 1024 px, 20.3rem at 390 px, and 43.8rem at 1280 px with 20 px text (the card look). So the layout and long-value tests at 1280 px with the default text size run on the table look, and the others run on the cards. Screenshots were read at 1280, 1024, and 390 px.
- After the screenshots, cards were tiled in columns of at least 18rem, so a label stays near its value at 1024 px. The section's 13 tests passed again.

## T4 (2026-12-06)

Each Durable Outputs row, read against the migration and the code:

- Views: `SYSTEM-SPEC.md` §4 names `v_stock_lots`, its 12 columns as the migration selects them, and its rows (lbs left above 0).
- Money figures: `docs/costing.md` names `v_stock_lots` in its list of views and `test/stock-lots.test.ts` in its list of suites. Its stock value section gives a row's value as lbs left times cost per lb, the per-kind sums equal to `v_stock_value`, and AC-0003's example (1,008, 900, and 810.5944).
- Screens: the overview's `src/app` row names five sections, "Stock by lot" last, with what it shows, its table and card looks, and the eight reads.
- Database and access: the overview's `supabase/migrations/` row names `v_stock_lots` among the home-screen views, `security_invoker`, with select granted to `authenticated` and `service_role` only. The Access model's list, now nine views, names it under the same revoke and grant.
- Data layer: the overview's `src/lib/` row names `listStockLots`, its read in pages of 500, and `readAllPages` taking each caller's key and label.
- Accepted risks: the `src/lib/` row states the paging gap past 500 lots, and the `src/app` row states that the order is the ledger's, not the cooler's. Each gives 2026-12-06 as the owner's date.
- Test suites: the `test/` row names `stock-lots.test.ts`, and the `test/e2e/` row names `stock-by-lot.spec.ts`.
- Decision record: the criteria are unchanged, and the `src/app` row states each choice as current behavior.
- Delivery coordination: the navigator check runs at close-work.
- No em dash was added to any of the three docs.

## T5 (2026-12-06)

- AC-0024: folder check, then `E2E_PORT=3200 npm test` at 07e27b7, run once a priming `npm run build` had stopped on the Next.js notice. Pass: Vitest 1,172 tests in 61 files, then the browser suite 1,295 tests (13.4 min). The whole run took 848 s. `pg_class` held 705 rows before and after, so the Realtime-slot approval was not used.
- AC-0025: `git diff origin/main...HEAD -- test/` and `git status --short test/` (no untracked test file). Changes to existing test files:
  - `test/e2e/home-page.ts`: `SECTIONS` gains "Stock by lot" fifth, and the helper comment says five sections. `test/e2e/home.spec.ts`: the section-order test's title says five sections and names AC-0014. Both are in the AC-0014 item.
  - `test/home-reads.test.ts`: `listStockLots` joins the list of Today's reads. The source-check titles name AC-0013, the pages they build hold eight reads, and the message reads "the elements are not the eight reads, once each" in all four places. The two pages that drop or rename `listStockOnHand` still drop or rename it. All are in the AC-0013 item. The new `RELATIONS_AND_READS` entry adds a test, which is not a changed expectation.
  - `test/sales-data.test.ts`: the three AC-0135 calls pass `(row) => row.sale_item_id, "sale lines"`. The rows and messages they assert are unchanged.
  - `test/db.ts`: `PARAM_TYPES` gains `p_lot_number` and `p_batch_number`, a helper and not an expectation.
  - No other existing test file changed.
- AC-0026: right before the seed, the folder check listed only `/Users/jakelee/Developer/meat-ops-sale-invoice`, which has no `supabase/.env` and so uses stack A. No other folder was on stack B. A scratch Vitest file, copied in as `test/zz-timing.test.ts` and deleted in the same command, ran `npx vitest run test/zz-timing.test.ts`. It reset the data, received 1,000 lots of 1 lb as `L-TIME-00000` to `L-TIME-00999` in one operator transaction, and confirmed with SQL that `v_stock_lots` held 1,000 rows. It then signed in as the operator and ran `listStockLots` 5 times. It timed each request to `v_stock_lots` from when the request was sent to when its body was read, using a `fetch` wrapper installed before the client was made. Pass: every run read 1,000 lines with no error, in two requests each.
  - Request 1 (rows 0 to 499): median 19.1 ms, range 15.9 to 35.6 ms.
  - Request 2 (rows 500 to 999): median 22.9 ms, range 17.1 to 28.3 ms.

## Code review round 1 (post-gates, 2026-12-06, in progress)

- Raw reports, saved verbatim and valid, in `.context/reviews/3e8c7c1d-2f72-4e46-9fdb-5308e3965356/1-post-gates-*-raw.md`: adversarial-reviewer 3 findings, quality-engineer 5, frontend-reviewer 2, security-reviewer Clean with a Not checked section. Adjudication was started for all four; no disposition is recorded yet.
- `npm run audit`: pass (one moderate advisory). `lint-spec-status`, `lint-graph-pointers --base-ref origin/main`, and `lint-priority-field`: pass.
- Probe for the adversarial review's finding 2, read-only on stack B holding 1,000 rows: `offset=500&limit=500` answered HTTP 206 with `500-999/1000`; `offset=1500&limit=500` answered HTTP 416, `PGRST103`, "An offset of 1500 was requested, but there are only 1000 rows." So a page read past a shrunken count is refused rather than retried.
- Adjudications, saved verbatim and valid as `1-post-gates-*-adjudication.md` beside the raw reports:
  - security-reviewer: Clean. All six Not checked notes were refuted as settled or outside the contract.
  - quality-engineer: 1 sustained (finding 1, Concern), 4 refuted (2 to 5).
  - adversarial-reviewer: 3 sustained, all Nits.
  - frontend-reviewer: finding 2 refuted, finding 1 indeterminate. The adjudicator asked for a measurement on the live signed-in route with text spacing raised, because the reviewer's evidence was a static rebuild.
- Dispositions:
  - Quality 1, fixed. The AC-0010 seed now numbers its lots in reverse of entry order, so only a `draw_rank` sort matches the SQL order. `npx vitest run test/stock-lots.test.ts -t "AC-0010"` passed. With `listStockLots` changed to order by `number` instead of `draw_rank`, it failed, 1 failed. After the read was restored, `test/stock-lots.test.ts` passed 15 of 15.
  - Adversarial 1, settled by the coordinating session. meat-ops-69 decided on the owner's delegation on 2026-12-06 to keep the early draft of `lot-count-and-write-off.md` on this branch. That session's copy is still changing, and it is marked Decomposed for a spec this branch lacks. The lot-count branch will be cut from main after this PR merges, so it modifies the file rather than adding it.
  - Adversarial 2, fixed in the docs. `design.md` (the `readAllPages` entry) and the overview's `src/lib/` row now say a page the database refuses throws at once, including one whose offset lies past a count that shrank below it. The probe above shows that PostgREST answers that read with HTTP 416. The read still fails closed.
  - Adversarial 3, fixed. `design.md` now names `test/stock-lots.test.ts` (including the 1,001-lot read and the 600-row stand-in), `test/e2e/stock-by-lot.spec.ts`, `test/home-reads.test.ts`, and `20261207031959_crew_labor.sql` for `produce_batch`.
  - Frontend 1, settled by measurement, then fixed. A new browser test, "WCAG 1.4.12: with text spacing raised, each value in the table look stays inside its own cell", runs on the live route at 1280 px with 16 px text. It first proves the table look is showing, then adds the 1.4.12 overrides. On the code before the fix it failed: `L-20261206-5e7537`, `1,234,567.891 lbs`, `$2,074,074.06`, and `L-20261206-c9aeb8` ran past their cells. In the table look, `VALUE` now adds `stock-table:whitespace-normal stock-table:break-words`. `E2E_PORT=3200 npm run test:e2e -- test/e2e/stock-by-lot.spec.ts test/e2e/home.spec.ts`: 42 passed, the AC-0021 one-line check at default spacing included.
  - Frontend 2, refuted, so no change.

## Code review round 2 (post-gates, delta `cc283f0..6c7b400`, 2026-12-06)

- Raw reports, saved verbatim and valid, as `2-post-gates-*-raw.md`: adversarial-reviewer 1 Nit, quality-engineer 1 Nit, frontend-reviewer 1 Concern. Each was checked against the files and accepted, so none needed adjudication.
- `E2E_PORT=3200 npm test` at 6c7b400, after the folder check: pass. Vitest 1,172 tests in 61 files, then the browser suite 1,296 tests (14.0 min). The whole run took 898 s.
- Dispositions:
  - Adversarial 1, fixed. `design.md` quoted SQL that `test/stock-lots.test.ts` does not hold. It now describes `lbsDisagreements()` and `valueAgreement()` as the test writes them.
  - Quality 1, fixed. The text-spacing test now requires exactly 17 measured values: two raw lines of six and one finished line of five. A value with no text box counts as outside its cell.
  - Frontend 1, fixed. Under text spacing, `stock-table:break-words` split `$2,074,074.06` between digits in the 7.5rem Value track. The Value track is now `minmax(8rem,1fr)` in both templates. The raw template's fixed minimums now come to 56.5rem with gaps and padding, under the 57rem switch. The test also fails when a line break splits a run of figures.
  - With the Value track set back to 7.5rem, the stronger test failed: "figures split across lines", `$2,074,074.06`. With 8rem, `test/e2e/stock-by-lot.spec.ts` plus `test/e2e/home.spec.ts` passed, 42 tests.

## Code review round 3 (post-gates, delta `6c7b400..8cc349e`, 2026-12-07)

- adversarial-reviewer and frontend-reviewer: both Clean with a Not checked section. Both adjudications are Clean, with every note refuted as settled or outside the contract. Files: `3-post-gates-*-raw.md` and `3-post-gates-*-adjudication.md`.
- Final full run, `E2E_PORT=3200 npm test` at 8cc349e, after the folder check: pass. Vitest 1,172 tests in 61 files, then the browser suite 1,296 tests (14.5 min). The whole run took 917 s. `pg_class` held 705 rows.
- Every finding from rounds 1 to 3 has a disposition. The current reviews are clean. `lint-spec-status`, `lint-graph-pointers --base-ref origin/main`, and `lint-priority-field` pass. Each of AC-0001 to AC-0032 is checked against the proof recorded above. Spec status is Shipped, and plan status is Done.

## Close-out (2026-12-07)

PR #72 merged at 2026-12-07T06:24:26Z (00:24 in America/Chicago) as `44597c5`. Each Durable Outputs row was read against `main` at `cb43764`:

- The views: `SYSTEM-SPEC.md` §4 lists `v_stock_lots` with its twelve columns, the rows it holds (lbs left above 0), `draw_rank`'s order, and its agreement with `v_stock_on_hand` and `v_stock_value`.
- The money figures: `docs/costing.md`'s opening lists name `v_stock_lots` and `test/stock-lots.test.ts`. Its stock value section gives a lot's value as `lbs_left × cost_per_lb`, says the values add up per kind to `raw_value` and `finished_value`, and gives AC-0003's example (1,008, 900, and 810.5944).
- The screens: the overview's `src/app/` row names Today's five sections in order, "Stock by lot" last, and what it shows: the groups, the lines and labels, "Used next", the note, the empty text, and the table and card looks.
- The database and access: the `supabase/migrations/` row and the Access model both name `v_stock_lots`, `security_invoker`, and its grants. The Access model lists ten views, and the migrations create ten.
- The data layer: the `src/lib/` row names `listStockLots`, its pages of 500 and their order, and that `readAllPages` takes each caller's key and label.
- Accepted risks: the `src/lib/` row states the paging gap past 500 lots, and the `src/app/` row states the ledger's order, each as current behavior accepted by the owner on 2026-12-06.
- The test suites: the `test/` row names `stock-lots.test.ts`, and the `test/e2e/` row names `stock-by-lot.spec.ts`.
- Decision record: the `src/app/` row states the owner's choices as current behavior: the section's place, every lot shown, "Used next", and the note's text. The follow-on is the intent `lot-count-and-write-off`.
- Delivery coordination: the navigator's record query shows `spec:stock-by-batch` under `intent:stock-by-batch` with no delivery diagnostic.

The open Assumptions have homes: the hosted push in the overview's "The hosted project" section, and how many lots a busy product carries in the intent's handoff. The intent's Delivery questions now point to where each was settled, with the hosted push still open.

`design.md` is Superseded by the overview, which holds every fact it decided that still holds. The lot-locations work, not yet on `main`, will extend `v_stock_lots`. So the overview does not mention it yet, and the intent's closure record notes it instead.

What the reviews set aside, and the coordinating session's (meat-ops-69) choices on the owner's delegation, 2026-12-07:

- Three items went to a new Draft intent, `docs/product/intents/stock-by-batch-review-nits.md`:
  - the vendor name's left or right alignment in the card look (frontend, round 1, finding 2);
  - the three copies of the paged-read wrapper (quality, round 1, finding 3);
  - the unmeasured fit on other system fonts and of a $10,000,000.00 Value under text spacing (frontend, rounds 2 and 3, Not checked).
- Left with no follow-on:
  - Quality round 1 finding 2, which noted that no test pins the table look. The round 1 text-spacing test now proves the table look shows at 1280 px before it measures.
  - Quality round 1 finding 4: renaming a label fails AC-0018's test and the exact value count.
  - Quality round 1 finding 5: only the sorted read reaches `groupsOf`.
  - Safari with VoiceOver: an app-wide gap, since every list in the app uses the same pattern and the suite runs in Chromium only.

The intent is Fulfilled with its closure record. Its cooler spot check and 90-day measure stay open in the intent. `docs/lifecycle/stock-by-batch.json` enrols the spec as `cool-30-days`, review on 2027-01-06.

The build folder `../meat-ops-stock-by-batch` stays until 2027-01-06: its ignored `.context/reviews/3e8c7c1d-2f72-4e46-9fdb-5308e3965356/` holds the review reports this ledger cites. It goes at the day-30 review.
