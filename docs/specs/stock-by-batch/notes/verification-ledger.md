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

- `security-reviewer`, spec-stage secure-design mode, with the `access-control` checklist inlined: `Clean — ready to commit.` with a `## Not checked` footer (live database behavior, the later hosted push, rendering, read cost, dependencies). Raw report: `.context/reviews/3e8c7c1d-2f72-4e46-9fdb-5308e3965356/1-pre-execute-security-reviewer-raw.md`.
- `finding-adjudicator` over the footer: `Clean — ready to commit.` Each footer item is outside what the spec stage settles: AC-0007, AC-0029, AC-0030, AC-0008, and AC-0009 already state the access rule as criteria.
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
