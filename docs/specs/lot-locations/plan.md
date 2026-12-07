# Plan: lot-locations

- **Spec:** [`spec.md`](spec.md)
- **Status:** Done <!-- Drafting | Approved | Executing | Done -->
- **Repository anchors:** the Access model, Write path, and Areas table in `docs/architecture/overview.md`, and the design [`design.md`](design.md). Base: `main` at `44597c5`, the merge of PR #72 (stock-by-batch). Analogous production work: `supabase/migrations/20261018053447_receipt_corrections.sql` (a ledger table with an identity order number, its one policy and grants, and a `SECURITY DEFINER` operation), `supabase/migrations/20261207044052_stock_lots.sql` (the view this change extends), `src/app/pricing/save-labor-rate.ts` with its action and `test/save-labor-rate.test.ts` (a write's decision apart from its action, tested with stand-ins), and `src/app/receiving/correct-dialog.tsx` (a native dialog that saves). Their tests: `test/batch-reversal.test.ts` (the `pg_locks` lock-order helper), `test/access.test.ts`, `test/stock-lots.test.ts`, `test/home-reads.test.ts`, and `test/e2e/stock-by-lot.spec.ts`. Named uncertainty: how the Move area and button split into client components is `implementation-discovered`.

> **Plan contract:** this is the implementation strategy. After approval, a
> change needs an **amendment** only when it touches the spec's protected
> sections (contract, scope and non-goals, durable outputs, agent rules, testing
> strategy, acceptance criteria, accepted risk) or its `Terminal Intent`. A change
> to tasks, tests, stubs, design, or approach needs none: the controller makes it
> as an in-envelope working-plan change while no execution attempt is open.
> Execution observations belong in `docs/specs/lot-locations/notes/verification-ledger.md`.
>
> **Not every field is contract.** `Touches`, `Tests` and `Done when` are what a
> completion gate reads. `Design`, `Approach`, `Grounding` and `Risks` are working
> material the controller corrects in place while no attempt is open.

## Approach

The first migration adds the two tables, the latest-move view, and `move_lot`, and its suite proves the rows, refusals, locks, and access before anything reads them. The second migration adds the location columns to `v_stock_lots` and the per-location sums, proved against `v_stock_on_hand`. The data layer then gains the two reads and the move call, and the move's decision and action are tested with stand-ins. Today gains the locations and the Move dialog last, because that step moves the read list existing tests pin. The durable docs and the recorded runs close the work. The riskiest part is the lock order: it holds only while the move takes the product-level row before anything else, and AC-0015 and AC-0016 read that from `pg_locks`.

## Constraints

- `AGENTS.md` hard rules 2, 3, 4, 6, 7, and 8, and `SYSTEM-SPEC.md` §5 and §11.
- The Access model in `docs/architecture/overview.md`: an operation runs as `SECURITY DEFINER` with an empty `search_path`, calls `private.assert_caller` first, and grants EXECUTE to `authenticated` only; a view runs as the caller, revokes all, and grants select to `authenticated` and `service_role` only. `CREATE OR REPLACE VIEW` clears `security_invoker`, so `v_stock_lots` changes by drop and create.
- Test setup writes the ledger only through the operations (`test/db.ts`). Locations are master data, so tests write them through `pg`, as `test/db.ts` writes vendors.
- Every install is `npm ci --ignore-scripts`. Before any reset or test run, run the folder check in `AGENTS.md`. The coordinating session (meat-ops-69) assigns the build folder and its stack: on stack A its full run is `npm test`, and on stack B it is `E2E_PORT=3200 npm test`.
- The stack holds only this branch's migrations whenever a task runs `npm run gen:types` and at every test run, because another branch's table would land in `src/lib/database.types.ts` and in `test/access.test.ts`'s walk. When the folder check lists no other folder on the stack, rebuild it from this folder's migrations by the `AGENTS.md` setup step for that stack (`supabase db reset` on A, `npm run db:reset:stack-b` on B). The coordinating session chooses the order in which folders use a stack, and has another folder rebuild from its own migrations before its next `npm run gen:types` or test run.
- Three other open specs change files this one changes: `lot-count-and-write-off` (Receiving, `src/lib/failures.ts`, the overview), `sale-invoice` (a migration, `test/access.test.ts` with `masterRound`, `test/db.ts`), and `stock-reports` (a migration, `test/access.test.ts`, `test/db.ts`). Whichever merges later rebases, keeps both sides, and renames its migration to sort after the other's.
- Tailwind v4 scans the docs, so this plan and the spec name no utility class.

## Construction tests

Most construction tests live under each task's `Tests:`.

**Integration tests:** `test/access.test.ts` walks every relation and function in `public`, so it covers the new tables, views, and operation once its fixture records a move and its master-data lists name `locations`.

**Manual verification:** AC-0043's and AC-0044's diff reads and AC-0045's timed run, all in T7.

## Durable-output map

| Durable output | Tasks | Implementation evidence | Closeout evidence |
| --- | --- | --- | --- |
| `SYSTEM-SPEC.md` §4 tables and views | T6 | The `locations`, `lot_moves`, `v_lot_locations`, `v_location_stock`, and `v_stock_lots` entries | `close-work` reads them against the migrations. |
| `SYSTEM-SPEC.md` §5 and §11 | T6 | The "Move a lot" entry, the lock paragraph, and `lot_moves` in both lists | `close-work` reads them against `move_lot`. |
| Overview Access model, Write path, `supabase/migrations/` row | T6 | The edited paragraphs and row | `close-work` reads each against the migrations. |
| Overview `src/app`, `src/lib/`, `test/`, `test/e2e/` rows | T6 | The edited rows | `close-work` reads each row whole. |
| Maintainer procedure | T6 | The master-data paragraph and the `lot_moves` paragraph with its query | `close-work` runs the query on a local stack. |
| Decision record | T1, T5, T6 | AC-0002, AC-0011, AC-0013, AC-0028 to AC-0038, AC-0046 green; the overview rows | `close-work` confirms the rows. |
| Delivery coordination | T1 | The spec's `Discovery` line | The navigator's record query for `intent:lot-locations` |

The design facts the code cannot show (why moves are the one home, why the product-level row comes first, why the Move pieces live in `src/app/move/`) are owned by `design.md` and, at closeout, the overview rows above.

## Design (LLD)

### Design decisions

- `lot_moves` is the only home of where a lot sits, and `v_lot_locations` is the only place its latest move is chosen; `v_stock_lots` and `move_lot` both read that view. Traces to AC-0010, AC-0011, AC-0020, AC-0021.
- `move_lot` takes the lot's product-level row first, as every operation does, then the lot's own row. Traces to AC-0015 to AC-0019.
- Per-location lbs are summed in `v_location_stock`, so the screen rounds exact sums. Traces to AC-0022, AC-0030.
- The Move pieces live in `src/app/move/`, so the parts under `src/app/home/` keep home-screen AC-0036. Traces to AC-0027.

Owned by: T1, T2, T5

### Data & schema

- `locations`: `id uuid` primary key with a generated default, `name text not null`, `created_at timestamptz not null default now()`; a check that the name has no whitespace at either end and is 1 to 40 characters; a unique index on `lower(name)`. RLS on; the three policies and the grants `vendors` has. Traces to AC-0001, AC-0003 to AC-0005.
- `lot_moves`: `id uuid` primary key; `lot_id` references `lots`, `finished_goods_id` references `finished_goods`, with `num_nonnulls(lot_id, finished_goods_id) = 1`; `from_location_id` and `to_location_id not null` reference `locations`, with a check that they differ; `moved_by uuid` with no foreign key; `moved_at timestamptz not null default now()`; `move_seq bigint generated always as identity`, unique. Indexes on `(lot_id, move_seq)` and `(finished_goods_id, move_seq)`. RLS on; one `operators_select` policy; select to `authenticated` and `service_role`; no privilege on the identity sequence for `anon`, `authenticated`, or `service_role`, as `receipt_corrections`. Traces to AC-0002, AC-0003, AC-0006, AC-0007.
- `v_lot_locations`: one row per `(kind, stock_id)`, the move with the highest `move_seq`, joined to `locations` for the name, in one branch per kind so a filter on kind and id reaches that kind's index. Traces to AC-0020, AC-0023.
- `v_stock_lots`: dropped and created with `location_id` and `location` from a left lateral lookup in `v_lot_locations` on kind and id in each branch, limited to one row so each read costs one index lookup per row and not the whole move history, then revoked and granted as before. Traces to AC-0021, AC-0023, AC-0045.
- `v_location_stock`: `product_id`, `location_id`, `location`, and `sum(lbs_left) as lbs` from `v_stock_lots`, grouped by the first three. Traces to AC-0022, AC-0023.

Owned by: T1, T2

### Interfaces & contracts

- `move_lot(p_kind text, p_stock_id uuid, p_location_id uuid) returns public.lot_moves`, in the order `design.md` section 3 gives, with the refusal texts AC-0013 lists. Traces to AC-0009 to AC-0019.
- `StockLot` gains `locationId: string | null` and `location: string | null`. `Location` is `{ id, name }`; `LocationStock` is `{ productId, locationId: string | null, location: string | null, lbs }`. Each new read pages through `readAllPages` with a total order (`id` for locations; `product_id`, then `location_id` with nulls first, for the sums), and `listLocations` then orders by lowercased name and id. Traces to AC-0024 to AC-0026.
- `moveLot(client, { kind, stockId, locationId })` in `src/lib/rpc.ts` throws `rpcError("moveLot", error)` as `adjustLot` does. Traces to AC-0037, AC-0038.

Owned by: T3, T4

### Component / module decomposition

- `src/app/move/move-lot.ts`: the decision, importing nothing from `next/*` or `src/app/_server/`, as `save-labor-rate.ts`: caller, then the location rule, then the write. `src/app/move/actions.ts`: the `"use server"` wrapper with `checkCaller`, `moveLot`, and `revalidatePath("/")`.
- `src/app/move/`: a client Move area that holds the one dialog and the status line for the section, and a client Move button that opens the dialog for its line. The dialog follows `correct-dialog.tsx`: native `<dialog>` with `showModal()`, Cancel first, a guard while the move is on its way, and a rejected action answered as no answer. Unlike that per-row dialog, its guard is a flag set from send to result, not the transition's pending state: the one shared dialog serves every line, and the move's transition stays pending until Today's refresh lands, so a dialog opened for another line in that gap would show Saving and refuse Escape.
- `src/app/home/stock-by-lot.tsx` takes `locations` and `locationStock` as props. With no location it renders exactly as it does on `main`. With locations it wraps its body in the Move area and adds the Location value, the totals line, the "Needs a location" list, and the buttons.
- `src/app/page.tsx` adds `listLocations(supabase)` and `listLocationStock(supabase)` to its `Promise.all`.

Owned by: T4, T5

### Behavior & rules

- Each line's Location value shows its name, or "No location yet". The totals line orders locations as `listLocations` does and puts "No location yet" last. Lbs through `formatWeight`.
- The dialog lists every location but the lot's last recorded one, in `listLocations` order, or says no other location is set up. The area shows every refusal and success the action returns, and a failed request, through one status path (the field error of AC-0035 stays in the open dialog): it closes the dialog, writes the status line, and moves focus to it; Cancel and Escape return focus to the opener while it is still in the page, else to that lot's other Move button in the section (Today's refresh after a move removes a moved lot's button from "Needs a location"), else to the section's heading.
- Traces to AC-0029 to AC-0037 and AC-0046.

Owned by: T5

### Failure, edge cases & resilience

- A refused read throws `<read> failed: <message>`, and Today shows its error view.
- A lot emptied and later refilled (by `reverse_batch` or `adjust_lot`) shows its last recorded location again, since its moves remain.
- A refused move reads the database's reason; a move with no answer, from the action or the browser, reads as possibly saved.
- Traces to AC-0026, AC-0037, AC-0038, AC-0046.

Owned by: T3, T4, T5

### Quality attributes (NFRs)

- Speed: AC-0045 times the two Today requests that read the latest-move join with 1,000 lots moved 3 times each.
- Layout and access checks reuse `expectNoSidewaysScroll`, `setLook`, `WIDTHS`, and `TEXT_SIZES` from `test/e2e/home-page.ts` and `checkPageState` from `test/e2e/a11y.ts`. Each Move button is a Tab stop, so page-state tests seed only a few lots: the check's Tab walk stops at 200 presses.

Owned by: T5, T7

## Tasks

### T1: The tables, the latest-move view, and the move hold the rows, refusals, locks, and access the criteria name

**Depends on:** none
**Touches:** `supabase/migrations/*_lot_moves.sql`, `src/lib/database.types.ts`, `test/db.ts`, `test/lot-moves.test.ts`, `test/access.test.ts`

**Tests:**
- A new Vitest file, `test/lot-moves.test.ts`, against the local stack, set up through the operations in `test/db.ts` and the sale fixture (TDD).
- `test/db.ts`: the reset's `truncate` list gains `lot_moves` and `locations`; `PARAM_TYPES` gains `p_kind`, `p_stock_id`, and `p_location_id`; a `moveCall(kind, stockId, locationId)` builder joins the other call builders; a helper inserts a made-up location through `pg`.
- AC-0001, AC-0002: inserts and rolled-back writes through `pg`, each refused write matched by its constraint.
- AC-0003, AC-0004, AC-0006, AC-0009, AC-0023 (for `v_lot_locations`): catalog reads of `relrowsecurity`, table and sequence privileges, `pg_policies` compared with `vendors`' and `receipt_corrections`', `prosecdef`, `proconfig`, `reloptions`, and `has_function_privilege`.
- AC-0010, AC-0011, AC-0012, AC-0013, and AC-0014: operator and non-operator sessions as `test/db.ts` builds them; AC-0012 compares `tableFingerprints` before and after.
- AC-0015, AC-0016: `relationsHeldWhileWaiting` as `test/batch-reversal.test.ts` writes it. AC-0017, AC-0018, and AC-0019: a `pg` session runs the first call and holds its transaction while the move is seen waiting in `pg_stat_activity`, then commits.
- AC-0020: rows compared with the latest move read by SQL, before and after a rename.
- `test/access.test.ts`: `MASTER_TABLES`, the insert order, `masterRow`, and `MASTER_UPDATE` gain `locations`, its rename value differing per round (the round's suffix in it) so the operator round does not collide with the `service_role` round's renamed row under the unique name; the fixture inserts a location and moves a lot; the per-operation arguments gain `move_lot` with a location the lot is not at (AC-0005, AC-0007, AC-0008, AC-0009).

**Approach:**
- Generate the migration's timestamp with the Supabase CLI, run `npm run gen:types` after `supabase migration up`, and keep the `move_lot` body in the order `design.md` section 3 gives.

**Done when:** `test/lot-moves.test.ts`, `test/access.test.ts`, and `npm run test:costing` pass, and `npm run typecheck` passes.

### T2: Stock by lot's view carries each lot's location, and the per-location lbs add up

**Depends on:** T1
**Touches:** `supabase/migrations/*_location_stock.sql`, `src/lib/database.types.ts`, `test/location-stock.test.ts`, `test/lot-moves.test.ts`

**Tests:**
- A new Vitest file, `test/location-stock.test.ts` (TDD).
- AC-0021: each row's two new columns compared with `v_lot_locations` by SQL; `test/stock-lots.test.ts` runs unchanged.
- AC-0022: after each step the criterion lists, compare in SQL `sum(lbs)` per product with `v_stock_on_hand`, and the products with rows with those with lbs on hand.
- AC-0023 for `v_stock_lots` and `v_location_stock`, and AC-0008 for `v_location_stock`, by the catalog and role reads T1 uses.
- In `test/lot-moves.test.ts`, a guard for AC-0045's reads, not its proof: `EXPLAIN ANALYZE` row counts on `lot_moves` show that `v_stock_lots`, `v_location_stock`, and a one-lot lookup in `v_lot_locations` read only the moves of the lots they return, under newer moves of each kind's emptied lots. It fails when a view edit brings back a read of the whole history, which the one-off timed run would not catch.

**Done when:** `test/location-stock.test.ts`, `test/lot-moves.test.ts`, `test/stock-lots.test.ts`, and `test/access.test.ts` pass, and `npm run typecheck` passes.

### T3: The reads return every location and every per-location sum, or throw

**Depends on:** T2
**Touches:** `src/lib/home.ts`, `test/location-stock.test.ts`, `test/home-reads.test.ts`

**Tests:**
- AC-0024: `listStockLots` lines carry the location; `test/stock-lots.test.ts`'s read cases run unchanged.
- AC-0025: the live order of `listLocations`, with names that differ only in letter case from their insert order; a stand-in client answering two pages for each read.
- AC-0026: the two reads join the relations-and-reads list in `test/home-reads.test.ts`, whose cases revoke select and expect a throw, and a case per read expects its own prefix, as `test/stock-lots.test.ts` does for `listStockLots`.

**Done when:** those cases pass and `npm run typecheck` passes.

### T4: The move's call, decision, and action answer every outcome

**Depends on:** T1
**Touches:** `src/lib/rpc.ts`, `src/lib/failures.ts`, `src/app/move/move-lot.ts`, `src/app/move/actions.ts`, `test/move-lot.test.ts`

**Tests:**
- A new Vitest file, `test/move-lot.test.ts`, with stand-in callers and writes, as `test/save-labor-rate.test.ts` (TDD).
- AC-0035's rule: no location chosen gives the field error and calls no write.
- AC-0037's text: a refusal with a code reads the lead, the engine text with a full stop, and the reload line.
- AC-0038: an ended session, a non-operator, a failed call before the write, and a write with no answer each give their text, and the first three call no write. All four return the same result kind (`refused`, as `save-labor-rate.ts` returns for each of its own), which the area shows through its one status path, so the two texts the browser does not cause take the path AC-0046's browser cases prove.

**Done when:** `test/move-lot.test.ts` passes and `npm run typecheck` passes.

### T5: Today shows where each lot sits and moves a lot

**Depends on:** T3, T4
**Touches:** `src/app/page.tsx`, `src/app/home/stock-by-lot.tsx`, `src/app/move/*.tsx`, `src/app/globals.css`, `test/home-reads.test.ts`, `test/e2e/lot-locations.spec.ts`

**Tests:**
- AC-0027: `test/home-reads.test.ts`'s read list gains the two reads, and its source-check cases move with it, within AC-0044's list.
- AC-0028: `test/e2e/stock-by-lot.spec.ts` runs unchanged.
- A new browser file, `test/e2e/lot-locations.spec.ts`, seeded through the operations and made-up locations: AC-0029, AC-0030, AC-0031, AC-0032, AC-0033, AC-0034, AC-0035, AC-0036, AC-0037, AC-0039, and AC-0046. AC-0039 counts the requests to the move action, as the repository's other double-press tests do. AC-0046 clears the session's cookies for its first case, swaps in the cookies of a non-operator signed in just before the swap for its second, so the token is fresh and the proxy does not refresh it into the not-allowed view (the non-operator account `NON_OPERATOR_EMAIL` in `test/users.ts`, signed in with `signInThroughForm` from `test/e2e/states.ts`), and fails the action's request with Playwright's request routing for its third. AC-0038's other two texts are not caused from the browser here; they reach the screen through the same one status path, which these three cases exercise, and the action's stand-in tests give their texts. AC-0037's other session is a `move_lot` call through `pg` after the page loads.
- AC-0040, AC-0047, AC-0041: the layout helpers, a copy in `test/e2e/lot-locations.spec.ts` of all four `TEXT_SPACING` overrides from `test/e2e/stock-by-lot.spec.ts` (a module-local const there, which AC-0028 keeps unchanged, so it is copied, not imported), and `checkPageState`, with the dialog open for its second state. AC-0047 finds its narrowest width by narrowing the viewport from 1280 px one pixel at a time while the group's header line (shown only in the table look) stays visible.

**Done when:** `test/home-reads.test.ts`, `test/e2e/stock-by-lot.spec.ts`, and `test/e2e/lot-locations.spec.ts` pass, and `npm run typecheck` passes.

### T6: The durable docs describe what shipped

**Depends on:** T5
**Touches:** `SYSTEM-SPEC.md`, `docs/architecture/overview.md`

**Tests:**
- Each Durable Outputs row's expected evidence is present; the `lot_moves` paragraph's query runs on the local stack and lists the moves a T5 seed made.

**Done when:** every row's evidence is in place and the query ran.

### T7: The full suite, the diff reads, and the timed run are recorded

**Depends on:** T6
**Touches:** `docs/specs/lot-locations/notes/verification-ledger.md`

**Tests:**
- AC-0042: the full suite as `AGENTS.md` gives for the folder's stack.
- AC-0043, AC-0044: the diff from the branch point, tracked and untracked, read against each list.
- AC-0045: 5 runs of a timing script outside the tracked tree, recorded with its command. T2's row-count guard keeps the reads from slipping back after this run.

**Done when:** the ledger records each result.

## Rollout

- **Delivery:** two migrations and one app build, applied together on the local stacks. With no location loaded, Today is unchanged. Rollback is in `design.md` section 5.
- **Infrastructure:** none.
- **External-system integration:** none.
- **Deployment sequencing:** both migrations reach a stack before an app build that reads them. The hosted project gets them later, with the owner's approval, in the order the overview's "The hosted project" section gives; the developer loads the real locations there afterwards.

## Risks

- AC-0015 and AC-0016 depend on seeing the move wait. The helper polls `pg_stat_activity` and fails when it never sees the wait, rather than passing.
- `lot-count-and-write-off`, `sale-invoice`, and `stock-reports` change some of the same files (Constraints); a rebase keeps both sides and reruns the full suite.
- Moving focus to the status line scrolls the page to the section's top after a move far down a long list. The status line names the lot, so the reader keeps their place by name.

## Changelog

- 2026-12-07: drafted, then repaired over four spec-stage review rounds (see `notes/verification-ledger.md`).
- 2026-12-07: approved, with every default the approval request listed, by the coordinating session (meat-ops-69) on the owner's delegation.
