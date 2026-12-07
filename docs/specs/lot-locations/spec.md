# Spec: lot-locations

- **Status:** Approved <!-- Draft | Approved | Implementing | Shipped | Archived -->
- **Owner:** jaketlee07
- **Plan:** [`plan.md`](plan.md)
- **Constrained by:** the Outcome Guardrail, Boundary, Product-to-experience handoff, De-risk limits, and `lot-locations` delivery contract in the intent [`docs/product/intents/lot-locations.md`](../../product/intents/lot-locations.md) and its parent [`docs/product/intents/warehouse-locations.md`](../../product/intents/warehouse-locations.md); the design [`design.md`](design.md); the choices the coordinating session (meat-ops-69) made on the owner's delegation on 2026-12-07; the hard rules in [`AGENTS.md`](../../../AGENTS.md); [`SYSTEM-SPEC.md`](../../../SYSTEM-SPEC.md) §4, §5, §6, and §11; the Access model and Write path in [`docs/architecture/overview.md`](../../architecture/overview.md); the stock-by-batch spec's criteria for "Stock by lot" ([`docs/specs/stock-by-batch/spec.md`](../stock-by-batch/spec.md)); the home-screen spec's AC-0036 ([`docs/specs/home-screen/spec.md`](../home-screen/spec.md))
- **Brief:** none
- **Discovery:** intent:lot-locations
- **Depends on:** none
- **Contract:** none (two tables, three views, and one operation that only this app reads and calls; no published interface)
- **Shape:** mixed
- **Risk triggers:** security-boundary, structural-interface, persistent-representation, multi-feature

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

On the Today page, the business owner sees where each raw lot and finished lot holding stock sits, how many lbs of each product sit at each location, and which lots have no location yet. A Move control moves a whole lot to another location, and every move is kept with who made it and when. Success is a lot moved from one location to another showing at the new one, with both locations' lbs for its product changing by its lbs left. Until the developer loads the first location, Today looks and works exactly as it does without this change.

## What Changes

- The table `locations`, master data the developer loads; the table `lot_moves`, one row for each move; the view `v_lot_locations`; and the operation `move_lot`: a new migration in `supabase/migrations/`. The view `v_location_stock` and `v_stock_lots` with two more columns: a second new migration.
- The row and function types: `src/lib/database.types.ts`, regenerated.
- The reads `listLocations` and `listLocationStock`, and the location on each `listStockLots` line: `src/lib/home.ts`. The operation call `moveLot`: `src/lib/rpc.ts`. The move's failure texts: `src/lib/failures.ts`.
- On Today: the reads in `src/app/page.tsx`; the location, the location totals, and the "Needs a location" list in `src/app/home/stock-by-lot.tsx`; and the Move dialog, its status line, its decision, and its server action in a new folder, `src/app/move/`.
- The test reset empties `lot_moves` and `locations`, and `test/access.test.ts` counts `locations` as master data.
- The schema, engine, and boundary lists, the overview's access model and write path, and its rows: `SYSTEM-SPEC.md`, `docs/architecture/overview.md`.

## Durable Outputs

This spec, its plan, its design, and its verification ledger are kept under `docs/specs/lot-locations/`. At closeout, the documents below, the code, and the tests hold every lasting fact, and the folder cools through `close-work`.

| Semantic role | Applicability | Destination | Owner | Expected evidence | Closeout condition |
| --- | --- | --- | --- | --- | --- |
| Current product truth: the schema and views | SYSTEM-SPEC's data model lists every table and view. | `SYSTEM-SPEC.md` §4: `locations` under "Reference and catalog", `lot_moves` under "Inventory and cost state", and the views list | `work-loop` implementer | `locations` and `lot_moves` with their columns; `v_lot_locations` and `v_location_stock` with their rows; `v_stock_lots` with `location_id` and `location`. | `close-work` reads each entry against the migration. |
| Current product truth: the engine and its boundary | §5 describes each operation and its locks, and §11 names the tables only operations write. | `SYSTEM-SPEC.md` §5, a "Move a lot" entry and the lock paragraph, and §11's list | `work-loop` implementer | The move's rules, refusals, and lock order as AC-0013 to AC-0019 state them, that it changes no lbs and no cost, and `lot_moves` in §5's and §11's lists of tables written only through operations. | `close-work` reads §5 and §11 against the migration. |
| Current architecture: the database and access | The overview's opening paragraph counts the functions that change the ledger; the Access model groups every table and lists each view; the Write path lists every operation. | `docs/architecture/overview.md`: the opening paragraph, the Access model (`locations` in the master-data group, `lot_moves` in the ledger group, the two views), the Write path, and the `supabase/migrations/` row | `work-loop` implementer | The opening paragraph counts `move_lot` among the functions that change the ledger; the rest name the new tables, views, `move_lot`, its grants, and its lock order. | `close-work` reads each against the migration. |
| Current architecture: the screens and data layer | The `src/app`, `src/lib/`, `test/`, and `test/e2e/` rows describe Today's sections, each typed read, and each suite. | `docs/architecture/overview.md`, those four rows | `work-loop` implementer | The `src/app` row names Stock by lot's locations and Move and the `src/app/move/` folder; the `src/lib/` row names `listLocations`, `listLocationStock`, and `moveLot`; the test rows name the new suites. | `close-work` reads each row whole against the code. |
| Maintainer procedure: loading locations and reading the moves | The developer loads the list as vendors are loaded, by the admin tooling the overview's Access model describes, and reads who moved each lot for the parent intent's spot check. | `docs/architecture/overview.md`, the Access model's master-data paragraph and its `lot_moves` paragraph | `work-loop` implementer | The master-data paragraph says the admin tooling loads and renames locations through `service_role`, never deletes one, and that real place names stay out of git. The `lot_moves` paragraph gives `design.md` section 6's history query. | `close-work` reads both paragraphs and runs the query on a local stack. |
| Decision record | The coordinating session's choices of 2026-12-07 on the owner's delegation: one table for moves with the location read through a view, the screen's layout, the dialog, the refusals, who moved shown nowhere on screen, and the access model. | This spec's criteria and `design.md`; the overview rows above as current behavior | Owner | AC-0002, AC-0011, AC-0013, AC-0028 to AC-0038, AC-0046; the overview rows | `close-work` confirms the overview states them as current behavior. |
| Delivery coordination | The intent names this spec as its leaf. | The intent's Decomposition; this spec's `Discovery` line | Lifecycle: `new-spec`, then `work-loop` | `navigate-intents` shows `spec:lot-locations` under `intent:lot-locations` with no delivery diagnostic. | `close-work` runs the navigator's record query for the intent. |
| User documentation | None. Meat Ops has no user guide. | None | None | None | None |
| Release history | None. The app has no version. | None | None | None | None |

## Agent Rules

### Always do

- Keep every figure, control name, role, and Tab order the existing pages show, except where an acceptance criterion below changes one.
- Run the folder check and the test commands `AGENTS.md` gives for the folder's stack.
- Stop any app or test server you start by its own PID.

### Ask first

- Any change to an existing database table, function, or operation, or to a view other than `v_stock_lots`.
- Changing an expectation in an existing test beyond what AC-0044 allows.
- Applying the migration to the hosted project, or loading locations into it.
- Stopping any service of a local Supabase stack.

### Never do

- Anything the delivery contract's Boundaries in the intent rule out, a new dependency or a new outbound call among them.
- Anything `AGENTS.md` hard rule 8 forbids. A real place name is real business data.
- Add a page, a route, or any control in the app that adds, renames, or removes a location.
- Show on screen who moved a lot or when.

## Testing Strategy

- **TDD against the local stack in Vitest (AC-0001, AC-0002, AC-0003, AC-0004, AC-0005, AC-0006, AC-0007, AC-0008, AC-0009, AC-0010, AC-0011, AC-0012, AC-0013, AC-0014, AC-0015, AC-0016, AC-0017, AC-0018, AC-0019, AC-0020, AC-0021, AC-0022, AC-0023, AC-0024, and AC-0026)**: each is a row, a refusal, a privilege, a lock, a sum, or a read the database returns, checked against the catalog, each role, `pg_locks`, and worked examples.
- **TDD in Vitest with a stand-in client or stand-in calls (AC-0025, AC-0038)**: a live stack cannot split a short list into pages, drop an answer, or end a session on demand, so stand-ins answer the reads and the move's decision. AC-0025's order case runs against the local stack.
- **Goal-based check, run in Vitest as a read of the page's source (AC-0027)**: where the reads live is a fact of the source text.
- **Visual / manual QA exercised by the end-to-end (E2E) browser suite (AC-0028, AC-0029, AC-0030, AC-0031, AC-0032, AC-0033, AC-0034, AC-0035, AC-0036, AC-0037, AC-0039, AC-0040, AC-0041, AC-0046, and AC-0047)**: each is a section, line, control, dialog, message, focus position, or layout the owner meets, read from the page's roles, text, and element boxes and from the rows the test seeded.
- **Goal-based check over the whole suite (AC-0042)**: the full suite passes.
- **Goal-based check, recorded in the verification ledger (AC-0043, AC-0044)**: a read of the branch's diff against the criteria's lists.
- **Measurement, recorded in the verification ledger (AC-0045)**: a number with a bar, the one stock-by-batch's AC-0026 set for the same read.

## Acceptance Criteria

In these criteria, a location's name is made up, a raw lot is a row of `lots`, and a finished lot is a row of `finished_goods`. The sale fixture is `saleFixture({ sale: true })` in `test/db.ts`: lot A of 5,000 lbs and lot B of 3,000 lbs of RAW-TOM, batch 1 and batch 2 of 502, and a 5,000-lb sale, which leave lot B and batch 2's finished lot holding stock.

### The tables

- [ ] **AC-0001.** `locations` holds a location's `id`, `name`, and `created_at`. A name is refused unless it is 1 to 40 characters long with no whitespace (a space, tab, carriage return, or line feed) at either end, and a name that matches an existing one when letter case is ignored is refused: after inserting "Cooler A", inserting "cooler a" is refused and `locations` holds one row. Renaming a location keeps its `id`.
- [ ] **AC-0002.** `lot_moves` holds one row for each move, with `id`; `lot_id` or `finished_goods_id`, exactly one of them set; `from_location_id`, empty when the lot had no location; `to_location_id`, always set; `moved_by`, the user id of the account that made the move, empty only for a move a database login made; `moved_at`; and `move_seq`, a number that orders moves, the latest highest. A row that sets both or neither of `lot_id` and `finished_goods_id`, has no `to_location_id`, or has a `from_location_id` equal to its `to_location_id` is refused, each written through `pg` inside a transaction the test rolls back.

### Access

- [ ] **AC-0003.** Row level security is on for `locations` and for `lot_moves`.
- [ ] **AC-0004.** In the catalog, `authenticated` and `service_role` each hold INSERT, SELECT, and UPDATE on `locations` and no other privilege, `anon` and `public` hold none, and `locations` has the same policies as `vendors`: the same names, commands, roles, and expressions.
- [ ] **AC-0005.** An operator and `service_role` each insert a location and rename it. `anon` and a signed-in non-operator are refused both. Each of `anon`, a signed-in non-operator, an operator, and `service_role` is refused a delete. Each refusal leaves `locations` as it was.
- [ ] **AC-0006.** In the catalog, `authenticated` and `service_role` each hold SELECT on `lot_moves` and no other privilege, `anon` and `public` hold none, `anon`, `authenticated`, and `service_role` hold no privilege on its identity sequence, and its one policy is `operators_select`, with the same command, roles, and expression as `receipt_corrections`' `operators_select`.
- [ ] **AC-0007.** Each of `anon`, a signed-in non-operator, an operator, and `service_role` is refused a direct insert, update, and delete on `lot_moves`, and each refusal changes no row.
- [ ] **AC-0008.** While the stack holds a move, a signed-in non-operator reads 0 rows of `locations`, `lot_moves`, `v_lot_locations`, and `v_location_stock`, `anon`'s read of each is refused, and an operator and `service_role` each read at least one row of each.
- [ ] **AC-0009.** `move_lot` runs as `SECURITY DEFINER` with an empty `search_path`, `authenticated` holds EXECUTE on it, and `anon`, `service_role`, and `public` do not.

### The move

- [ ] **AC-0010.** An operator's `move_lot('raw', <lot B>, <Cooler A>)`, with lot B at no location, writes one `lot_moves` row with lot B's `lot_id`, an empty `from_location_id`, Cooler A's `to_location_id`, the operator's user id as `moved_by`, and a `moved_at` between the times read just before and just after the call, and returns that row. A second call moving lot B to Freezer writes a row whose `from_location_id` is Cooler A's. `move_lot('finished', <batch 2's finished lot>, <Cooler A>)` does the same with `finished_goods_id`.
- [ ] **AC-0011.** Every move stays readable: after lot B moves to Cooler A, then to Freezer, then back to Cooler A, `lot_moves` holds three rows for lot B, in `move_seq` order, with from, to, mover, and time (none to Cooler A, Cooler A to Freezer, Freezer to Cooler A), and the first two rows equal what they were when they were written.
- [ ] **AC-0012.** `move_lot` changes no lbs and no cost: after moves of lot B and of batch 2's finished lot, every `public` table other than `lot_moves` holds exactly the rows it held before the moves.
- [ ] **AC-0013.** `move_lot` refuses each call below, writes no row, and raises a message that reads, after its `move_lot: ` prefix, exactly as given. When more than one applies, the first in this list is raised:
  - a kind other than `raw` or `finished`: "Invalid kind, use raw or finished";
  - no location: "Choose a location";
  - a location id that `locations` does not hold: "That location doesn't exist";
  - a lot or finished lot id that does not exist: "Lot <id> not found" or "Finished lot <id> not found";
  - a void lot: "Lot <lot number> is void"; a finished lot whose batch is reversed: "Batch <batch number> is reversed";
  - a lot or finished lot with no lbs left: "Lot <lot number> has no lbs left" or "Batch <batch number> has no lbs left";
  - a lot whose last recorded location is that location: "Lot <lot number> is already recorded at <name>" or "Batch <batch number> is already recorded at <name>".
- [ ] **AC-0014.** `move_lot` checks its caller before its arguments: a signed-in non-operator's call with valid arguments, and one with no location, are each refused with SQLSTATE 42501 and write no row.
- [ ] **AC-0015.** `move_lot` of a raw lot takes the raw product's stock row before it locks or writes any other row: in the sale fixture, while a `pg` session holds RAW-TOM's `inventory_balances` row `FOR UPDATE`, a move of lot B waits on that row, and while it waits, `pg_locks` shows its backend holding a `RowShareLock` or `RowExclusiveLock` relation lock on no table or index other than `inventory_balances` and its primary key.
- [ ] **AC-0016.** `move_lot` of a finished lot takes the finished product's `products` row before it locks or writes any other row: in the sale fixture, while a `pg` session holds 502's `products` row `FOR NO KEY UPDATE`, a move of batch 2's finished lot waits on that row, and while it waits, `pg_locks` shows its backend holding a `RowShareLock` or `RowExclusiveLock` relation lock on no table or index other than `products` and its indexes.
- [ ] **AC-0017.** A raw move reads the lot's state after its lock: in the sale fixture with a location loaded, while a `pg` session that has called `adjust_lot` to set lot B to 0 lbs holds its transaction open, a move of lot B waits; after the session commits, the move is refused with "Lot <lot B's number> has no lbs left" and writes no row.
- [ ] **AC-0018.** A finished move reads its batch's state after its lock: in the sale fixture with a location loaded, while a `pg` session that has called `reverse_batch` on batch 2 holds its transaction open, a move of batch 2's finished lot waits; after the session commits, the move is refused with "Batch <batch 2's number> is reversed" and writes no row.
- [ ] **AC-0019.** A move waits behind another move of the same lot: while a `pg` session that has moved lot B to Cooler A holds its transaction open, a second session's move of lot B to Freezer waits; after the first commits, the second writes a row whose `from_location_id` is Cooler A's.

### The views

- [ ] **AC-0020.** `v_lot_locations` holds one row for each lot and finished lot with at least one move, and no other row: its `kind` (`raw` or `finished`), `stock_id`, and the `location_id` and location name, as `location`, of its move with the highest `move_seq`. After a location is renamed, its rows show the new name.
- [ ] **AC-0021.** `v_stock_lots` has two more columns, `location_id` and `location`, which equal its row's `v_lot_locations` row's, and are empty for a row with no move. Its other columns and rows are unchanged: `test/stock-lots.test.ts` passes unchanged.
- [ ] **AC-0022.** `v_location_stock` holds one row for each product and location holding lbs, and one for each product's lbs with no location: `product_id`, `location_id` (empty for lbs with no location), `location`, and `lbs`, the sum of `lbs_left` over that product's `v_stock_lots` rows at that location. For every product, the sum of `lbs` over its rows equals its `lbs_on_hand` in `v_stock_on_hand`, and a product with no lbs on hand has no row, compared exactly in the database after each of a receipt, a move, a batch, a sale, a voided receipt, a voided sale, a corrected receipt, a lot adjusted down, and a reversed batch.
- [ ] **AC-0023.** `v_lot_locations`, `v_stock_lots`, and `v_location_stock` each have catalog options of exactly `security_invoker=true`, `authenticated` and `service_role` each hold SELECT on each and no other privilege, and `anon` and `public` hold none.

### The reads

- [ ] **AC-0024.** Each `listStockLots` line carries its row's `location_id` and `location` as `locationId` and `location`, null when the row has none. `listStockLots` otherwise returns what it returned: stock-by-batch's AC-0010 to AC-0012 tests pass unchanged.
- [ ] **AC-0025.** `listLocations` returns every location, each once, ordered by name ignoring letter case and then by id, and `listLocationStock` returns every `v_location_stock` row, each once. Each reads page by page as `listStockLots` does: given a stand-in client that answers in two pages, each returns both pages' rows.
- [ ] **AC-0026.** When the database refuses its read, `listLocations` throws an error whose message starts `listLocations failed:` and `listLocationStock` one whose message starts `listLocationStock failed:`, and neither returns a list.
- [ ] **AC-0027.** `src/app/page.tsx` awaits `listLocations` and `listLocationStock` as bare calls inside its one `Promise.all`, and the source check in `test/home-reads.test.ts` passes with both in its list of Today's reads. Every file under `src/app/home/` still passes the home-screen AC-0036 import check.

### Stock by lot with locations

- [ ] **AC-0028.** With no row in `locations` and lots of more than one product holding stock, "Stock by lot" shows no "Location" label, no "No location yet" text, no location totals line, no "Needs a location" heading, and no button whose name starts with "Move", and `test/e2e/stock-by-lot.spec.ts` passes unchanged.
- [ ] **AC-0029.** With at least one location, each line in a product group shows its location, labelled "Location": the location's name, or "No location yet" for a line with none.
- [ ] **AC-0030.** With at least one location, each product group shows one line under its heading that lists, for each location holding the product's lbs, "<name>: <lbs>" in name order ignoring letter case, then "No location yet: <lbs>" when some of its lbs have no location, joined by ", ". With RAW-TOM's lots of 600 lbs at Cooler A and 500 lbs with no location, the line reads "Cooler A: 600 lbs, No location yet: 500 lbs".
- [ ] **AC-0031.** With at least one location and at least one line with no location, the section shows, after its note and before its first product group, a list headed "Needs a location" with one item for each line that has no location, in the order those lines run in the product groups. Each item shows its product's code and description, "Lot" or "Batch" with its number, and its lbs left. With every line placed, neither the list nor its heading shows.
- [ ] **AC-0032.** With at least one location, each line in a product group and each item in "Needs a location" has a button named "Move lot <lot number>" for a raw lot or "Move batch <batch number>" for a finished lot.

### The Move dialog

- [ ] **AC-0033.** Pressing a Move button opens a modal dialog titled "Move lot <lot number>" or "Move batch <batch number>". It reads "Last recorded at <name>." or "It has no location yet.", has a select labelled "Location" whose first option is "Choose a location" followed by every location except the lot's last recorded one, in name order ignoring letter case, and has the buttons Cancel and then Move. Focus starts on Cancel. When no other location is loaded, the dialog reads "No other location is set up." in place of the select, and Cancel is its only button.
- [ ] **AC-0034.** Cancel, and Escape, close the dialog, write no row, and return focus to the button that opened it.
- [ ] **AC-0035.** Pressing Move with "Choose a location" chosen keeps the dialog open, shows "Choose a location." as the select's error, tied to it, and writes no row.
- [ ] **AC-0036.** Choosing a location and pressing Move writes the move and closes the dialog. Then, with no reload, a status line directly under the "Stock by lot" heading reads "Lot <lot number> moved to <name>." or "Batch <batch number> moved to <name>." and has focus, and the lot's line shows the new location. With AC-0030's stock, moving the 500-lb lot to Cooler A takes it out of "Needs a location" and makes RAW-TOM's totals line read "Cooler A: 1,100 lbs"; moving the 600-lb lot from Cooler A to Freezer next makes it read "Cooler A: 500 lbs, Freezer: 600 lbs".
- [ ] **AC-0037.** A move the database refuses closes the dialog, and the status line reads "The move wasn't saved.", the refusal's text after its prefix with a full stop, and "Reload to see the latest stock.", and has focus. With lot B moved to Freezer by another session after the page loaded, choosing Freezer for lot B reads "The move wasn't saved. Lot <lot B's number> is already recorded at Freezer. Reload to see the latest stock."
- [ ] **AC-0038.** The move's server action returns these texts, and writes no row where the text says so:
  - when the session ended after the page loaded: "You're signed out. Sign in again to save this move." and no row;
  - when the account is not an operator: "The move wasn't saved. This account isn't allowed to use Meat Ops." and no row;
  - when a call before the move fails: "The move wasn't saved. Try again in a moment." and no row;
  - when its call to the database gets no answer: "The move may have been saved. Reload this page to check it."
- [ ] **AC-0039.** Pressing Move in the dialog twice in quick succession sends one request to the move action, writes one move, and leaves the status line reading AC-0036's text for that move.
- [ ] **AC-0046.** Each text AC-0038 lists shows as AC-0037's refusal does, both when the move action returns it and when the page shows AC-0038's no-answer text because its request to the move action failed: the dialog closes, and the status line under the heading reads the text and has focus. In the browser, a move pressed after the session's cookies were cleared reads AC-0038's signed-out text and writes no row, a move pressed after the cookies were swapped for a signed-in non-operator's reads AC-0038's non-operator text and writes no row, and a move whose request to the move action fails reads AC-0038's no-answer text.

### Layout and page state

- [ ] **AC-0040.** With a made-up location named "Overflowblastfreezerholdingareabackdocks" (40 letters, no space) and stock-by-batch AC-0021's long values, at 390 px, 1024 px, and 1280 px, at the default text size and with the browser's text size at 20 px, each location name in "Stock by lot" shows whole inside the element that holds it, wrapping onto more lines rather than overflowing it or being cut off, each lot or batch number, date, and figure stays on one line inside its own element, and `/` does not scroll sideways.
- [ ] **AC-0047.** With locations loaded, AC-0040's long values, and the `TEXT_SPACING` overrides in `test/e2e/stock-by-lot.spec.ts` (WCAG 1.4.12), at the default text size, both at 1280 px and at the narrowest whole-pixel viewport width at which "Stock by lot" still shows as a table, each value stays inside its own cell and no figure splits across lines.
- [ ] **AC-0041.** The browser suite's page-state check (`checkPageState`) reports no violation on `/` with locations, location totals, and a "Needs a location" list showing, and with the Move dialog open.

### Regressions

- [ ] **AC-0042.** The full suite passes, run as `AGENTS.md` gives for the folder's stack, the golden costing suite included.
- [ ] **AC-0043.** Read from the branch point with `main`, no migration changes other than this spec's two new ones, and no database function that exists on `main` changes.
- [ ] **AC-0044.** Read from the branch point with `main`, tracked and untracked, the only changed expectations in existing test files are these. The values, names, and orders the changed lines assert are otherwise unchanged. A test added to an existing file is not a changed expectation. A change the owner approves under Ask first, recorded in the verification ledger with its date, joins this list.
  - `test/access.test.ts`: `MASTER_TABLES` and the master-data insert order gain `locations`, with its insert and update payloads; the fixture records a move; and the per-operation arguments gain `move_lot` (AC-0005, AC-0007 to AC-0009).
  - `test/home-reads.test.ts`: the list of Today's reads gains `listLocations` and `listLocationStock`, and its source-check tests move with it: their titles, the pages they build, and the checker message that counts the reads with every assertion of that message (AC-0027). Its list of relations and reads gains the new reads.
- [ ] **AC-0045.** The verification ledger records at least 5 runs on a local stack holding 1,000 lots with lbs left, each moved 3 times, and in every run each request `listStockLots` and `listLocationStock` send to the database answers in under 100 ms, timed in the app's data layer from the request sent to the response read. Every run reads as the operator and returns one line for each row the views hold, with no error. The ledger gives the run count, each request's median and range, the rows each run read, and the command that produced the timings.

## Follow-ons

- jaketlee07: [`docs/product/intents/lot-location-at-entry.md`](../../product/intents/lot-location-at-entry.md). Receiving, invoice Save receipts, and Production offer an optional Location field, so a new lot's first move is written when it is entered.
- jaketlee07: [`docs/product/intents/trace-lot-location.md`](../../product/intents/trace-lot-location.md). Trace shows where each lot a recall touches sits now, read from `v_lot_locations`.

## Assumptions

- Defaulted: Product: a location name's limits. Default: 1 to 40 characters, no whitespace at either end, unique ignoring letter case; if wrong: the table's checks, AC-0001, and AC-0040 change (settled by: the coordinating session).
- Defaulted: Product: with no location loaded, Today shows no location text or Move control at all. Default: as AC-0028 states, so the migration can reach the hosted project before the list is loaded; if wrong: AC-0028 and the section's empty-list rule change (settled by: the coordinating session).
- Defaulted: Product: the move's texts: the dialog's wording, "Choose a location.", the status lines, and the texts in AC-0013, AC-0033, AC-0036, AC-0037, and AC-0038; if wrong: strings and those criteria change (settled by: the coordinating session).
- Defaulted: Technical: the hosted project. Default: the build changes only the local stacks; the migration reaches the hosted project later with the owner's approval, in the order the overview's "The hosted project" section gives, and the developer loads the real locations there afterwards; if wrong: a hosted task joins the plan (settled by: the owner).
- Technical: experience-design pack not installed: design intent for this surface is ungrounded. The Correct dialog on Receiving and Today's other sections stand in.
- Product: how many lots a busy day leaves with no location is unknown until real use: how long "Needs a location" grows on the hosted project before the first moves is ungrounded.
