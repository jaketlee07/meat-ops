# Spec: stock-by-batch

- **Status:** Implementing <!-- Draft | Approved | Implementing | Shipped | Archived -->
- **Owner:** jaketlee07
- **Plan:** [`plan.md`](plan.md)
- **Constrained by:** the Outcome Guardrail, Boundary, Product-to-experience handoff, and `stock-by-batch` delivery contract in the intent [`docs/product/intents/stock-by-batch.md`](../../product/intents/stock-by-batch.md); the design [`design.md`](design.md), whose choices the owner made on 2026-12-06; the hard rules in [`AGENTS.md`](../../../AGENTS.md); [`SYSTEM-SPEC.md`](../../../SYSTEM-SPEC.md) §5, §6, and §11; the Access model in [`docs/architecture/overview.md`](../../architecture/overview.md)
- **Brief:** none
- **Discovery:** intent:stock-by-batch
- **Depends on:** none
- **Contract:** none (one view that only this app reads; no published interface)
- **Shape:** mixed
- **Risk triggers:** security-boundary, persistent-representation, multi-feature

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

On the Today page, the business owner sees every raw lot and finished batch that still holds stock, grouped by product and oldest first, each with its number, vendor (raw lots only), date, lbs left, cost per lb, and value at cost, with the one the next batch or sale uses marked "Used next". Success is naming any product's oldest lot and its lbs left from Today alone, with each product's lots adding up to its Stock on hand figure and each kind's values adding up to its stock value tile.

## What Changes

- The view `v_stock_lots`, one row for each lot or finished lot that holds stock: a new migration in `supabase/migrations/`.
- The view's row type: `src/lib/database.types.ts`, regenerated.
- The read `listStockLots`, which reads every page of the view: `src/lib/home.ts`.
- The paging helper `readAllPages`, which takes the key and the label its caller names: `src/lib/trace.ts`, with its callers in `src/lib/trace.ts` and `src/lib/production.ts`.
- A fifth Today section, "Stock by lot", after "Stock on hand": `src/app/page.tsx` and a new part in `src/app/home/`.
- The views list, the costing reference, and the overview's rows: `SYSTEM-SPEC.md`, `docs/costing.md`, `docs/architecture/overview.md`.

## Durable Outputs

This spec, its plan, its design, and its verification ledger are kept under `docs/specs/stock-by-batch/`. At closeout, the documents below, the code, and the tests hold every lasting fact, and the folder cools through `close-work`.

| Semantic role | Applicability | Destination | Owner | Expected evidence | Closeout condition |
| --- | --- | --- | --- | --- | --- |
| Current product truth: the views | SYSTEM-SPEC's data model lists every view. | `SYSTEM-SPEC.md`, the views list in §4 | `work-loop` implementer | The list names `v_stock_lots` with its columns and which rows it holds. | `close-work` reads the entry against the migration. |
| Current product truth: the money figures | The costing reference lists every view that holds cost math and the suites that check it. | `docs/costing.md`: its opening lists of views and suites, and its stock value section | `work-loop` implementer | The opening lists name `v_stock_lots` and its suite. The stock value section says a lot's value is its lbs left times its cost per lb, that the values add up per kind to `v_stock_value`, and gives AC-0003's example. | `close-work` reads it against the view. |
| Current architecture: the screens | The overview's `src/app` row describes Today's sections in order. | `docs/architecture/overview.md`, the `src/app` row | `work-loop` implementer | The row names five sections in order, "Stock by lot" last, and what it shows. | `close-work` reads the row whole against the code. |
| Current architecture: the database and access | The `supabase/migrations/` row and the Access model list each view and who reads it. | `docs/architecture/overview.md`, the `supabase/migrations/` row and the Access model | `work-loop` implementer | Both name `v_stock_lots`, `security_invoker`, and its grants. | `close-work` reads both against the migration. |
| Current architecture: the data layer | The overview's `src/lib/` row describes each typed read. | `docs/architecture/overview.md`, the `src/lib/` row | `work-loop` implementer | The row names `listStockLots`, its paged read, and that `readAllPages` takes its caller's key and label. | `close-work` reads the row against `src/lib/`. |
| Accepted risks | The owner accepted two risks on 2026-12-06 (`design.md`, section 7). | `docs/architecture/overview.md`: the `src/lib/` row for the paging gap, and the `src/app` row for the ledger's order | `work-loop` implementer | Each row states its risk as current behavior, with the date the owner accepted it. | `close-work` confirms both rows state them. |
| Current architecture: the test suites | The overview's `test/` and `test/e2e/` rows list each suite. | `docs/architecture/overview.md`, the `test/` and `test/e2e/` rows | `work-loop` implementer | The rows list this spec's new suites. | `close-work` reads both rows whole. |
| Decision record | The owner's choices of 2026-12-06: the section's place, every lot shown, the "Used next" tag, the note's text, and the follow-on. | This spec's criteria; the overview's `src/app` row as current behavior | Owner | AC-0014, AC-0031, AC-0027, AC-0015, AC-0016, AC-0017, AC-0018, AC-0032, AC-0019, AC-0020; the overview row | `close-work` confirms the overview states them as current behavior. |
| Delivery coordination | The intent names this spec as its leaf. | The intent's Decomposition; this spec's `Discovery` line | Lifecycle: `new-spec`, then `work-loop` | `navigate-intents` shows `spec:stock-by-batch` under `intent:stock-by-batch` with no delivery diagnostic. | `close-work` runs the navigator's record query for the intent. |
| User documentation | None. Meat Ops has no user guide. | None | None | None | None |
| Release history | None. The app has no version. | None | None | None | None |

## Agent Rules

### Always do

- Keep every figure, control name, role, and Tab order the existing pages show, except where an acceptance criterion below changes one.
- Run the folder check and the test commands `AGENTS.md` gives for the folder's stack.
- Stop any app or test server you start by its own PID.

### Ask first

- Any change to an existing database table, function, operation, or view, `v_stock_on_hand` and `v_stock_value` included.
- Changing an expectation in an existing test beyond what AC-0025 allows.
- Applying the migration to the hosted project.
- Stopping any service of a local Supabase stack.

### Never do

- Add a dependency to `package.json`.
- Add a page, a route, or a folder under `src/`.
- Add a control that hides, pages, or filters the lines in "Stock by lot".

## Testing Strategy

- **TDD against the local stack in Vitest (AC-0001, AC-0002, AC-0003, AC-0004, AC-0028, AC-0005, AC-0006, AC-0007, AC-0029, AC-0030, AC-0008, AC-0009, AC-0010, AC-0011)**: each is a row, a value, an order, a privilege, or a read the database returns, checked against worked examples, each role, and the catalog.
- **TDD in Vitest with a stand-in client (AC-0012)**: a live stack cannot change its row count between two page reads on demand, so a stand-in client answers the reads `listStockLots` makes.
- **Goal-based check, run in Vitest as a read of the page's source (AC-0013)**: where the read runs is a fact of the source text, so a source read decides it.
- **Visual / manual QA exercised by the end-to-end (E2E) browser suite (AC-0014, AC-0031, AC-0027, AC-0015, AC-0016, AC-0017, AC-0018, AC-0032, AC-0019, AC-0020, AC-0021, AC-0022, AC-0023)**: each is a section, line, figure, or layout the owner meets, read from the page's roles, text, and element boxes and from the rows the test seeded.
- **Goal-based check over the whole suite (AC-0024)**: the full suite passes.
- **Goal-based check, recorded in the verification ledger (AC-0025)**: a read of the branch's test diff against the criterion's list.
- **Measurement, recorded in the verification ledger (AC-0026)**: a number with a bar. There is no baseline to compare, because nothing reads the view before this change.

## Acceptance Criteria

### The view

- [ ] **AC-0001.** `v_stock_lots` holds one row for each lot whose `remaining_lbs` is above 0, one row for each finished good whose `lbs_remaining` is above 0, and no other row: after receipts, a batch, a sale, a voided receipt, a reversed batch, and a lot adjusted to 0 lbs, its `stock_id` values are exactly the ids of the lots and finished goods with lbs left above 0.
- [ ] **AC-0002.** Each row of `v_stock_lots` carries its stock's values. A lot's row has `kind` `raw`; its product's `product_id`, `code`, and `description`; `number` its `lot_number`; `vendor` its vendor's name; `stock_date` its `received_date`; `lbs_left` its `remaining_lbs`; and `cost_per_lb` its `current_unit_cost`. A finished good's row has `kind` `finished`; its finished product's `product_id`, `code`, and `description`; `number` its batch's `batch_number`; `vendor` null; `stock_date` its `produced_date`; `lbs_left` its `lbs_remaining`; and `cost_per_lb` its `cost_per_lb`.
- [ ] **AC-0003.** A row's `value` is its `lbs_left` times its `cost_per_lb`, unrounded: after receipts of 1,000 lbs at $1.6800/lb and then 500 lbs at $1.8000/lb of the made-up raw product RAW-TOM, and a batch of its finished product 502 from 400 raw lbs (308 finished lbs at $2.6318/lb), the two lots' values are 1008.0000000 and 900.0000000 and the batch's is 810.5944000.
- [ ] **AC-0004.** For each product, the `draw_rank` values of its rows are exactly 1 up to its number of rows, and a lot or finished good emptied earlier takes no rank.
- [ ] **AC-0028.** A batch (for a raw product) or a sale (for a finished product), dated on or after every listed date, draws from the product's rows in `draw_rank` order: with one older row and three rows on one later date, entered in an order that differs from both their id order and their number order, a draw that reaches rank 3 takes ranks 1 and 2 whole, takes the rest from rank 3, and takes nothing from rank 4.
- [ ] **AC-0005.** For every product, the sum of `lbs_left` over its rows equals its `lbs_on_hand` in `v_stock_on_hand`, and a product whose `lbs_on_hand` is 0 has no row. This holds after each of a receipt, a batch, a sale, a voided receipt, a voided sale, a corrected receipt, a lot adjusted down, and a reversed batch.
- [ ] **AC-0006.** The sum of `value` over the `raw` rows equals `v_stock_value`'s `raw_value`, and the sum over the `finished` rows equals its `finished_value`, compared exactly in the database after each step AC-0005 lists.
- [ ] **AC-0007.** `anon`'s read of `v_stock_lots` is refused.
- [ ] **AC-0029.** While the stack holds a lot with lbs left, a signed-in non-operator reads no row of `v_stock_lots`.
- [ ] **AC-0030.** While the stack holds a lot with lbs left, an operator and `service_role` each read at least one row of `v_stock_lots`.
- [ ] **AC-0008.** In the catalog, neither `anon` nor `public` holds any privilege on `v_stock_lots`, and `authenticated` and `service_role` each hold SELECT and no other privilege on it.
- [ ] **AC-0009.** `v_stock_lots` runs as the caller: its catalog options are exactly `security_invoker=true`.

### The read

- [ ] **AC-0010.** `listStockLots` returns one line for each row of `v_stock_lots`, each once, ordered by product code, then `draw_rank`, then `stock_id`: with `max_rows` + 1 lots holding stock, where `max_rows` is the most rows one database read returns, read from `supabase/config.toml`, it returns `max_rows` + 1 lines.
- [ ] **AC-0011.** When the database refuses the read of `v_stock_lots`, `listStockLots` throws an error whose message starts `listStockLots failed:` and returns no list.
- [ ] **AC-0012.** When the row count the view reports differs between page reads in each of two full reads, `listStockLots` throws an error whose message is `listStockLots failed: the stock lots changed while they were being read` and returns no list.
- [ ] **AC-0013.** `src/app/page.tsx` awaits `listStockLots` as a bare call inside its one `Promise.all`, and the source check in `test/home-reads.test.ts` passes with `listStockLots` in its list of Today's reads.

### The Stock by lot section

- [ ] **AC-0014.** In the page's source, "Stock by lot" is the fifth section of `/`, after "Stock on hand".
- [ ] **AC-0031.** At 390 px, 1024 px, and 1280 px, at the default text size and with the browser's text size at 20 px, "Stock by lot" starts on screen below both "Today's entries" and "Stock on hand".
- [ ] **AC-0027.** At the widths and text sizes AC-0031 names, "Stock by lot" has the same left and right edges as "Sales and stock value", within 1 px.
- [ ] **AC-0015.** With any row in `v_stock_lots`, "Stock by lot" reads "Oldest first, the order batches and sales use stock. It matches the cooler only after a count." under its heading.
- [ ] **AC-0016.** "Stock by lot" holds one group for each product with a row in `v_stock_lots`, each headed by the product's code and description, and the groups run in the order their products run in "Stock on hand".
- [ ] **AC-0017.** Each group lists every row of its product in `draw_rank` order: with 25 lots of one product holding stock, its group lists all 25.
- [ ] **AC-0018.** Each raw lot's line shows its lot number, vendor, received date, lbs left, cost per lb, and value, labelled "Lot", "Vendor", "Received", "Lbs left", "Cost per lb", and "Value". Each finished lot's line shows its batch number, produced date, lbs left, cost per lb, and value, labelled "Batch", "Produced", "Lbs left", "Cost per lb", and "Value", and no vendor.
- [ ] **AC-0032.** Each line's figures and date read as Today formats them: with AC-0003's stock, RAW-TOM's lines read "600 lbs", "$1.6800/lb", "$1,008.00" and "500 lbs", "$1.8000/lb", "$900.00", 502's line reads "308 lbs", "$2.6318/lb", "$810.59", and each date reads in the form "Jun 1, 2026".
- [ ] **AC-0019.** In each group, the first line, and no other, carries the tag "Used next".
- [ ] **AC-0020.** With no lot and no finished good holding stock, the only text "Stock by lot" shows below its heading is "No lot holds stock."
- [ ] **AC-0021.** With the long values set, at the widths and text sizes AC-0031 names, each lot or batch number, date, lbs, cost per lb, and value in "Stock by lot" stays on one line inside the element that holds that one value. The long values, all dated the app's today: receipts of 1,800,000 lbs and then 1,234,567.891 lbs of RAW-TOM at $1.6800/lb, a batch of 502 from 1,800,000 raw lbs with a measured 1,386,000.123 finished lbs, and a sale of 1,000,000.123 lbs of 502 at $3.5000/lb. They leave RAW-TOM's second lot at "1,234,567.891 lbs" and "$2,074,074.06", and 502's batch at "386,000 lbs" and "$1,015,874.80".
- [ ] **AC-0022.** With AC-0021's long values set, at the widths and text sizes AC-0031 names, `/` does not scroll sideways.
- [ ] **AC-0023.** The browser suite's page-state check (`checkPageState`) reports no violation on `/` with "Stock by lot" listing raw and finished lots of more than one product, and with it reading "No lot holds stock."

### Regressions

- [ ] **AC-0024.** The full suite passes, run as `AGENTS.md` gives for the folder's stack.
- [ ] **AC-0025.** Read from the branch point with `main`, tracked and untracked, the only changed expectations in existing test files are these. The values, names, and orders the changed lines assert are otherwise unchanged. A test added to an existing file is not a changed expectation. A change the owner approves under Ask first, recorded in the verification ledger with its date, joins this list.
  - `SECTIONS` in `test/e2e/home-page.ts` gains "Stock by lot" as its fifth entry, and every existing test and helper that reads `SECTIONS` moves with it, titles that count the sections included (AC-0014).
  - The list of Today's reads in `test/home-reads.test.ts` gains `listStockLots`, and its source-check tests move with it: their titles, the pages they build, and the checker message that counts the reads with every assertion of that message (AC-0013).
  - The three calls of `readAllPages` in `test/sales-data.test.ts` pass the sale line key and the label "sale lines", with their asserted messages and call counts unchanged (the paging change What Changes names).
- [ ] **AC-0026.** The verification ledger records at least 5 runs on a local stack holding 1,000 lots with lbs left, and in every run each request `listStockLots` sends to the database answers in under 100 ms, timed in the app's data layer from the request sent to the response read. Every run reads as the operator and returns one line for each row the view holds, with no error. The ledger gives the run count, each request's median and range, the rows each run read, and the command that produced the timings.

## Follow-ons

- jaketlee07: [`docs/product/intents/lot-count-and-write-off.md`](../../product/intents/lot-count-and-write-off.md). A page that records a cooler count or a write-off on a raw lot. Until it ships, the intent's 90-day measure reads zero, and no count can bring the ledger back in line with the cooler.

## Assumptions

- Defaulted: Product: the empty line's text. Default: "No lot holds stock."; if wrong: one string and AC-0020 change (settled by: the owner).
- Defaulted: Product: the line labels. Default: "Lot", "Vendor", "Received", "Lbs left", "Cost per lb", "Value", "Batch", and "Produced"; if wrong: the labels and AC-0018 change (settled by: the owner).
- Defaulted: Technical: the hosted project. Default: the build changes only the local stacks, and the migration reaches the hosted project later with the owner's approval, in the order the overview's "The hosted project" section gives; if wrong: a hosted push task joins the plan (settled by: the owner).
- Technical: experience-design pack not installed: design intent for this surface is ungrounded. The look of Today's other sections stands in.
- Product: how many lots a busy product carries is unknown until the real data loads: how long "Stock by lot" grows with every lot shown is ungrounded.
- Technical: above 500 lots holding stock, a save that keeps the row count and lands between two page reads can leave one lot out of "Stock by lot" and show one stale lot until the next reload: accepted by the owner on 2026-12-06 (`design.md`, section 7).
- Product: the lines show the order the ledger uses, which matches the cooler only after a count: accepted by the owner on 2026-12-06 (the intent's De-risk).
