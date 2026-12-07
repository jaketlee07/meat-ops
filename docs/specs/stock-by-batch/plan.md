# Plan: stock-by-batch

- **Spec:** [`spec.md`](spec.md)
- **Status:** Executing <!-- Drafting | Approved | Executing | Done -->
- **Repository anchors:** the Access model and the Areas table in `docs/architecture/overview.md`, and the design [`design.md`](design.md). Analogous production work: `supabase/migrations/20261110031106_home_figures.sql` (caller-run views with revoke and grant), `listStockOnHand` in `src/lib/home.ts` with `src/app/home/stock-on-hand.tsx` (a Today read and the part that renders it), `readAllPages` in `src/lib/trace.ts` (the complete paged read), and `src/app/trace/lot-list.tsx` with its custom variant in `src/app/globals.css` (a list that is cards in a narrow container and a table in a wide one). Their tests: `test/home-figures.test.ts`, `test/home-reads.test.ts`, `test/sales-data.test.ts` (its three `readAllPages` cases), `test/access.test.ts`, and `test/e2e/home.spec.ts`. Named uncertainty: the container width at which the lines become a table is `implementation-discovered`.

> **Plan contract:** this is the implementation strategy. After approval, a
> change needs an **amendment** only when it touches the spec's protected
> sections (contract, scope and non-goals, durable outputs, agent rules, testing
> strategy, acceptance criteria, accepted risk) or its `Terminal Intent`. A change
> to tasks, tests, stubs, design, or approach needs none: the controller makes it
> as an in-envelope working-plan change while no execution attempt is open.
> Execution observations belong in `docs/specs/stock-by-batch/notes/verification-ledger.md`.
>
> **Not every field is contract.** `Touches`, `Tests` and `Done when` are what a
> completion gate reads. `Design`, `Approach`, `Grounding` and `Risks` are working
> material the controller corrects in place while no attempt is open.

## Approach

One migration adds `v_stock_lots`, and its suite proves the rows, values, ranks, sums, and access against the engine before anything reads the view. The data layer then gains `listStockLots`, which pages through the view with `readAllPages` once that helper takes its caller's key and label. Today gains the "Stock by lot" part last, because that step moves the section list and the read list that existing tests pin. The durable docs and the recorded runs close the work. The riskiest part is the draw-order proof: it holds only when the seed's three same-date rows are entered in an order that neither their ids nor their numbers reproduce.

## Constraints

- `AGENTS.md` hard rules 2, 3, 4, 6, and 7, and `SYSTEM-SPEC.md` §11.
- The Access model in `docs/architecture/overview.md`: a view runs as the caller, revokes all, and grants select to `authenticated` and `service_role` only. `CREATE OR REPLACE VIEW` clears `security_invoker`, so the migration uses `create view`.
- Test setup writes the ledger only through the operations (`test/db.ts`).
- Every install is `npm ci --ignore-scripts`. Before any reset or test run, run the folder check in `AGENTS.md`. The build folder's stack is set when the folder is made: on stack A its full run is `npm test`, and on stack B it is `E2E_PORT=3200 npm test`.
- The stack holds only this branch's migrations whenever T1 runs `npm run gen:types` and at every test run, because another branch's table would land in `src/lib/database.types.ts` and in `test/access.test.ts`'s walk. When the folder check lists no other folder on the stack, rebuild it from this folder's migrations by the `AGENTS.md` setup step for that stack (`supabase db reset` on A, `npm run db:reset:stack-b` on B). The coordinating session chooses the stack and the order in which folders use it. Before this folder's rebuild drops another folder's migrations, the coordinating session has that folder rebuild from its own migrations by the same step before its next `npm run gen:types` or test run.
- Tailwind v4 scans the docs, so this plan and the spec name no utility class.

## Construction tests

Most construction tests live under each task's `Tests:`.

**Integration tests:** `test/access.test.ts` walks every relation in `public`, so it covers `v_stock_lots` with no edit. Its fixture records a receipt, a batch, and a sale that is not voided, which leaves the view holding rows.

**Manual verification:** AC-0025's diff read and AC-0026's timed run, both in T5.

## Durable-output map

| Durable output | Tasks | Implementation evidence | Closeout evidence |
| --- | --- | --- | --- |
| `SYSTEM-SPEC.md` views list | T4 | The `v_stock_lots` entry | `close-work` reads it against the migration. |
| `docs/costing.md` opening lists and stock value section | T4 | The entries and AC-0003's example | `close-work` reads them against the view. |
| Overview `src/app`, `supabase/migrations/`, Access model, and `src/lib/` rows, the two accepted risks included | T4 | The edited rows | `close-work` reads each row whole. |
| Overview `test/` and `test/e2e/` rows | T4 | The new suites named | `close-work` reads both rows. |
| Decision record | T3, T4 | AC-0014, AC-0031, AC-0027, AC-0015, AC-0016, AC-0017, AC-0018, AC-0032, AC-0019, and AC-0020 green; the overview's `src/app` row | `close-work` confirms the row. |
| Delivery coordination | T1 | The spec's `Discovery` line | The navigator's record query for `intent:stock-by-batch` |

The design facts below that the code cannot show (why the view is the single source, why pages are keyed on `stock_id`, the two accepted risks) are owned by `design.md` and, at closeout, the overview rows above.

## Design (LLD)

### Design decisions

- One view, `v_stock_lots`, is the only source for which stock is listed, its draw rank, and its value, because value is cost math (`SYSTEM-SPEC.md` §11). It rests on the engine drawing only rows with lbs left, oldest date first, then entry order. Traces to AC-0001 to AC-0006 and AC-0028.
- `listStockLots` reads the view whole through `readAllPages`, keyed on `stock_id`, in pages of `PAGE_SIZE` (500), ordered by `code`, `draw_rank`, `stock_id`. That order is total, so offset pages neither repeat nor skip a row while the set holds still. Traces to AC-0010 and AC-0012.
- `readAllPages(readPage, keyOf, what)` replaces the fixed `sale_item_id` key. Its throw reads "the {what} changed while they were being read", so the sale-line callers keep their message by passing "sale lines". Traces to AC-0012 and AC-0025.
- The part takes its lines as props and reads nothing, so a failed read reaches Today's error view, as the other Today reads do. Traces to AC-0013.

Owned by: T1, T2, T3

### Data & schema

- One `union all` of two branches, each filtered to lbs left above 0 before `row_number()` runs, so ranks count only rows the engine can draw:
  - lots joined to `products` and `vendors`, ranked per `product_id` over `received_date, receipt_seq`;
  - finished goods joined to `products` (by `finished_product_id`) and `production_batches` (by `batch_id`), ranked per `finished_product_id` over `produced_date, produced_seq`, with `vendor` null.
- `value` is `lbs_left * cost_per_lb`, unrounded, as `v_stock_value` computes it. `cost_per_lb` for a lot is `current_unit_cost`.
- Then `revoke all ... from public, anon, authenticated, service_role` and `grant select ... to authenticated, service_role`, as `20261110031106_home_figures.sql` does. A rolled-back probe on stack A on 2026-12-06 built this view and found: ranks matching a batch's draw over a same-date tie, lbs and values agreeing with `v_stock_on_hand` and `v_stock_value`, and AC-0003's values exactly.
- Traces to AC-0001 to AC-0009 and AC-0028 to AC-0030.

Owned by: T1

### Interfaces & contracts

- `StockLot` in `src/lib/home.ts`: `{ stockId, kind: "raw" | "finished", productId, code, description, number, vendor: string | null, stockDate, drawRank, lbsLeft, costPerLb, value }`. `kind` narrows from the view's text and throws on any other value; `vendor` passes through as nullable, since every finished row holds null there, and every other column the generated types mark nullable goes through `required()`, as `listStockOnHand` does.
- `listStockLots` never turns a failure into a short or empty list. The page reader it hands to `readAllPages` throws `listStockLots failed: <message>` on a refused read, and `listStockLots` rethrows the count-change error from `readAllPages` as `listStockLots failed: <message>`, as every other read in `src/lib/home.ts` words its failure.
- Traces to AC-0010 to AC-0012.

Owned by: T2

### Component / module decomposition

- A new part in `src/app/home/` renders the section: one group per product, a group heading of code and description, then the lines. It imports `format.ts` and types only.
- Each line is a card of labelled values in a narrow container and a table row with one shared header in a wide one, following `src/app/trace/lot-list.tsx`: its own named container and custom variant in `src/app/globals.css`, with the labels kept for screen readers in the table look. A raw group and a finished group carry different labels.
- `src/app/page.tsx` adds `listStockLots(supabase)` to its `Promise.all` and renders the part after the pair of Today's entries and Stock on hand.
- Traces to AC-0013 to AC-0022, AC-0027, AC-0031, and AC-0032.

Owned by: T3

### Behavior & rules

- The part groups consecutive lines by `productId`, which the read's order makes contiguous, and adds nothing up.
- The note shows only when there is a line. The "Used next" tag uses the existing `StatusTag` and goes on each group's first line.
- Lbs through `formatWeight`, cost per lb through `formatCostPerLb`, value through `formatMoney`, and dates through `formatDate`.
- Traces to AC-0015 to AC-0020 and AC-0032.

Owned by: T3

### Failure, edge cases & resilience

- A refused read throws `listStockLots failed: <message>`, and Today shows its error view.
- A count that changes through two full reads throws. A save that keeps the count between pages is the accepted risk in the spec's Assumptions.
- Traces to AC-0011 and AC-0012.

Owned by: T2

### Quality attributes (NFRs)

- Speed: on 2026-12-06, the rolled-back probe measured the second page's query at about 2 ms and the count at about 0.4 ms in the database, with 1,005 lots holding stock. AC-0026 times the real requests through the app's client.
- Layout and access checks reuse `expectNoSidewaysScroll`, `setLook`, `WIDTHS`, and `TEXT_SIZES` from `test/e2e/home-page.ts` and `checkPageState` from `test/e2e/a11y.ts`.

Owned by: T5, T3

## Tasks

### T1: The view holds the rows, values, ranks, sums, and access the criteria name

**Depends on:** none
**Touches:** `supabase/migrations/*_stock_lots.sql`, `src/lib/database.types.ts`, `test/db.ts`, `test/stock-lots.test.ts`

**Tests:**
- A new Vitest file, `test/stock-lots.test.ts`, against the local stack, set up through the operations in `test/db.ts` (TDD). `PARAM_TYPES` in `test/db.ts` gains `p_lot_number` and `p_batch_number` (both `text`), so a test can pass the explicit numbers `receive_lot` and `produce_batch` already accept.
- AC-0001: after the steps the criterion lists, the set of `stock_id` values equals the ids read with SQL from `lots` and `finished_goods` with lbs left above 0.
- AC-0002: the seed includes a receipt corrected with `correct_receipt`, so a view that read `unit_cost` fails; each row's columns are compared with its source rows read with SQL.
- AC-0003: values read as text, as `test/home-figures.test.ts` reads `v_stock_value`.
- AC-0004: a batch empties a raw product's oldest lot and a sale empties a finished product's oldest finished good, each while a later row of that product still holds stock; then each of the two products' rows' ranks are exactly 1 up to their count.
- AC-0028, for raw lots drawn by `produce_batch` and finished goods drawn by `record_sale`: per kind, the seed is exactly three rows on one later date and then one row on an older date, entered with explicit numbers in the reverse of their entry order, so number order always differs from entry order and entry order alone does not put the older row first. Ids come from the database: while the three later rows' id order equals their entry order, the test empties the tables with `resetTestData` and seeds again, up to 10 times, and fails if it never differs. The draw is checked by the lbs it took per row (`production_batch_lots.lbs_consumed` by `lot_id`, `sale_items.lbs_sold` by `finished_goods_id`) against the ranks read before the draw: ranks 1 and 2 whole, the rest from rank 3, nothing from rank 4.
- AC-0029, AC-0030: the role reads `test/home-figures.test.ts` runs for its views.
- AC-0005 and AC-0006: after each step, compare in SQL: `sum(lbs_left)` per product with `v_stock_on_hand`, and `sum(value)` per kind with `v_stock_value`.
- AC-0007, AC-0008, AC-0009: the anon read and the catalog queries `test/home-figures.test.ts` runs for its views.

**Approach:**
- Generate the migration's timestamp with the Supabase CLI and run `npm run gen:types` after `supabase migration up`, so the row type comes from the database.

**Done when:** `test/stock-lots.test.ts` and `test/access.test.ts` pass, and `npm run typecheck` passes.

### T2: `listStockLots` returns every row, or throws

**Depends on:** T1
**Touches:** `src/lib/trace.ts`, `src/lib/production.ts`, `src/lib/home.ts`, `test/sales-data.test.ts`, `test/home-reads.test.ts`, `test/stock-lots.test.ts`

**Tests:** (TDD in Vitest: against the local stack, except AC-0012 and the `readAllPages` cases, which use stand-ins)
- AC-0010: `max_rows` read from `supabase/config.toml` as `test/sales-data.test.ts` reads it; `max_rows` + 1 lots of RAW-TOM received through `receive_lot` in one `inOperatorTransaction`, each with an explicit lot number no other lot holds, since a generated number can collide over that many receipts on one date; `listStockLots` as the operator returns `max_rows` + 1 lines whose `stockId` order equals `select stock_id from v_stock_lots order by code, draw_rank, stock_id` read with SQL.
- AC-0011: a case in `test/stock-lots.test.ts` titled for AC-0011 revokes select on `v_stock_lots` from `authenticated`, expects `listStockLots` to reject with a message that starts `listStockLots failed:`, and restores the grant. `RELATIONS_AND_READS` in `test/home-reads.test.ts` also gains `["v_stock_lots", (client) => listStockLots(client)]`.
- AC-0012: `listStockLots` driven by a stand-in client whose view reads return rows keyed on `stock_id` with a count that changes on every read (its shape is `implementation-discovered`, built to answer the calls `listStockLots` makes) rejects with the criterion's full message after `2 * Math.ceil(600 / PAGE_SIZE)` page reads.
- AC-0025: the three `readAllPages` cases in `test/sales-data.test.ts` pass with `(row) => row.sale_item_id` and `"sale lines"` added.

**Done when:** `test/stock-lots.test.ts`, `test/home-reads.test.ts`, and `test/sales-data.test.ts` pass, and `npm run typecheck` passes.

### T3: Today shows "Stock by lot"

**Depends on:** T2
**Touches:** `src/app/page.tsx`, `src/app/home/*`, `src/app/globals.css`, `test/e2e/home-page.ts`, `test/e2e/home.spec.ts`, `test/e2e/stock-by-lot.spec.ts`, `test/home-reads.test.ts`

**Tests:** (Visual / manual QA exercised by the browser suite; AC-0013 is a goal-based source check in Vitest)
- AC-0013: the list of Today's reads in `test/home-reads.test.ts` gains `listStockLots`, the source check's titles name AC-0013 beside the home-screen criterion they already name, and the check passes on `src/app/page.tsx`.
- AC-0014: `SECTIONS` in `test/e2e/home-page.ts` gains "Stock by lot", so the existing section-order test checks five sections in source order.
- AC-0031 and AC-0027: a new test in `test/e2e/stock-by-lot.spec.ts` checks, at each width and text size, that the section's top is at or below the bottom of both "Today's entries" and "Stock on hand", and that its left and right edges are within 1 px of "Sales and stock value"'s.
- AC-0015, AC-0016, AC-0017, AC-0018, AC-0032, AC-0019, AC-0020, AC-0021, AC-0022, AC-0023: `test/e2e/stock-by-lot.spec.ts`, seeded through the operations and dated from the app's today, as `test/e2e/home.spec.ts` seeds.
  - AC-0016: three products (RAW-TOM, RAW-CHK, and 502); the groups' codes are compared with the order of the same codes in `stockShown`.
  - AC-0017: 25 lots of RAW-TOM; the group's lot numbers are compared with the view's `number` order read with SQL.
  - AC-0019: two groups, each with more than one line.
  - AC-0015: once with only finished goods holding stock, and once with raw lots.
  - AC-0021: a check local to `test/e2e/stock-by-lot.spec.ts` measures each value element against its nearest ancestor that has a box (computed display other than `contents`): one line box, no overflow (`scrollWidth` not above `clientWidth`), and inside that ancestor. `expectWhole` stays unchanged, because the table look sets each label-and-value pair to `display: contents`, which has no box.
  - AC-0022: `expectNoSidewaysScroll` at each width and text size.
  - AC-0023: `checkPageState` in the filled state and in the empty state.

**Done when:** the named tests and the rest of `test/e2e/home.spec.ts` pass.

### T4: The durable docs describe what shipped

**Depends on:** T3
**Touches:** `SYSTEM-SPEC.md`, `docs/costing.md`, `docs/architecture/overview.md`

**Tests:**
- Goal-based: each row of the spec's Durable Outputs table holds its expected evidence, read against the migration and the code.

**Done when:** the verification ledger records that read, row by row.

### T5: The full suite, the diff read, and the timed run are recorded

**Depends on:** T4
**Touches:** `docs/specs/stock-by-batch/notes/verification-ledger.md`

**Tests:** (goal-based checks for AC-0024 and AC-0025; Measurement for AC-0026)
- AC-0024: the full run for the build folder's stack, after the folder check.
- AC-0025: `git diff main...HEAD -- test/` and `git status --short test/`, each changed expectation matched to the criterion's list.
- AC-0026: right before the seed, the folder check in `AGENTS.md` lists no other folder on the build folder's stack, and the ledger records that result beside the timing. A scratch script, never committed, then receives 1,000 lots with explicit distinct lot numbers through `receive_lot` in one operator transaction on that stack, signs in as the operator and times each request of `listStockLots` through the app's typed client over at least 5 runs. Every run must return as many lines as `v_stock_lots` holds, counted with SQL, with no error. It records the run count, each request's median and range, and the rows each run read, and the ledger keeps the command that ran it. The script is deleted with its scratch in the same command. The next test run resets the stack.

**Done when:** the verification ledger records each result with its date.

## Rollout

- **Delivery:** one migration and one app build, applied together on the local stacks. Rollback is a later migration that drops the view once the app stops reading it. Nothing stored changes.
- **Infrastructure:** none.
- **External-system integration:** none.
- **Deployment sequencing:** the migration reaches a stack before an app build that reads the view. The hosted project gets it later, with the owner's approval, in the order the overview's "The hosted project" section gives.

## Risks

- AC-0028's seed has random ids. The test checks its own seed and seeds again while the ids cannot separate the sort keys, so a run that never gets a usable seed fails rather than passing.
- Seeding `max_rows` + 1 lots (1,001 while `max_rows` is 1,000) adds run time to `test/stock-lots.test.ts`. On 2026-12-06, a rolled-back probe on stack A received 1,001 lots in one statement in 193 ms inside the database; one call per lot from the test adds a round trip each.
- The section-order test's check that "Stock on hand" sits beside "Today's entries" only at 1280 px with default text stays as it is. A layout that moves either section breaks it.

## Changelog
