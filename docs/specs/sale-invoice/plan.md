# Plan: sale-invoice

- **Spec:** [`spec.md`](spec.md)
- **Status:** Done <!-- Drafting | Approved | Executing | Done -->
- **Repository anchors:** the Access model, Write path, and Areas table in `docs/architecture/overview.md`. Analogous production work: `supabase/migrations/20261110031106_home_figures.sql` (caller-run views with revoke and grant) and `supabase/migrations/20261007182816_access_lockdown.sql` (master-data grants and operator policies); `src/app/sales/page.tsx` with `src/lib/sales.ts` (a page that settles the caller, then reads a view through the data layer). Their tests: `test/home-figures.test.ts`, `test/access.test.ts`, and `test/e2e/sales.spec.ts`. Named uncertainty: `src/` has no print styles yet, so the print rules have no precedent and their means are `implementation-discovered`.

> **Plan contract:** this is the implementation strategy. After approval, a
> change needs an **amendment** only when it touches the spec's protected
> sections (contract, scope and non-goals, durable outputs, agent rules, testing
> strategy, acceptance criteria, accepted risk) or its `Terminal Intent`. A change
> to tasks, tests, stubs, design, or approach needs none: the controller makes it
> as an in-envelope working-plan change while no execution attempt is open.
> Execution observations belong in `docs/specs/sale-invoice/notes/verification-ledger.md`.
>
> **Not every field is contract.** `Touches`, `Tests` and `Done when` are what a
> completion gate reads. `Design`, `Approach`, `Grounding` and `Risks` are working
> material the controller corrects in place while no attempt is open.

## Approach

One migration adds the terms column, the `business_details` table, and the `v_sale_invoice` view. The access suite learns the new master-data table in the same task, since its catalog-wide checks would otherwise treat the table as a ledger table and fail. The data layer then gains one read for an invoice, and a server page at `/sales/<sale id>/invoice` renders it inside the app shell with a print button and print rules scoped to that page. The Sales result panel and Recent sales rows gain the "Invoice" link last, because that is the step that changes the Tab-stop lists the existing browser tests pin. The seed and the durable docs close the work. The riskiest part is the Recent sales row (see Risks).

## Constraints

- `AGENTS.md` hard rules 2, 3, 4, 6, 7, and 8, and `SYSTEM-SPEC.md` §11.
- The Access model and Write path in `docs/architecture/overview.md`. This delivery adds no app write.
- The Sales form takes at most 2 decimal places for a price per lb and 3 for lbs (`src/lib/sale-input.ts`).
- Every install is `npm ci --ignore-scripts`. Before any reset or test run, run the folder check in `AGENTS.md`.
- Tailwind v4 scans the docs, so this plan and the spec name no utility class.

## Construction tests

Most construction tests live under **Tasks** below.

**Integration tests:** `npm test` runs the new database suite, the new browser suite, and every existing suite together; AC-0034 is read from that run.

**Manual verification:** after a reset of stack A, the owner opens a seeded sale's invoice in Chrome on this Mac, picks "Print or save as PDF", and checks the print preview shows one page with the invoice alone. The result goes to the verification ledger.

## Durable-output map

| Durable output | Tasks | Implementation evidence | Closeout evidence |
| --- | --- | --- | --- |
| Current product truth: `SYSTEM-SPEC.md` §4 | T7 | The §4 diff | §4 names the column, the table and its fields, and the view and its columns, as the migration built them. |
| Current architecture: `docs/architecture/overview.md` | T7 | The overview diff | Each place the spec's closeout condition names says what shipped, with counts that equal the lists they count. |
| Decision rationale: the intent's `### Decomposition decisions` | none; `close-work` writes it | The intent diff in the close-out PR | What the spec's Decision rationale closeout condition names. |

## Design (LLD)

### Design decisions

Owned by: T1, T2, T3, T4, T5, T6

**Owner decisions.** jaketlee07 made each of these in chat on 2026-12-06, from a short list of options, choosing it over the option named.

1. Payment terms are whole days on each customer, with 0 meaning due on receipt, set by the seed for the demo (AC-0001, AC-0002, AC-0016, AC-0022). Chosen over a picker on Sales, which adds an app write to `customers`, and over a fixed list of terms, which needs a migration for each new term.
2. The business's name, address, and phone live in one database record, made up in the seed and real only on the hosted record, entered outside git (AC-0003, AC-0004, AC-0020, AC-0035). Chosen over values in `.env`, which every machine and the tests would each set, and over leaving them off the demo.
3. Operators and `service_role` may insert and update that record through the Data API and never delete it, as with customers (AC-0004, AC-0037, AC-0044, AC-0045). Chosen over allowing only direct database work.
4. Only a sale with a customer offers an invoice, and a voided sale's invoice still opens, marked Void (AC-0010, AC-0017, AC-0018, AC-0019, AC-0023). Chosen over offering no invoice for a voided sale, and over an invoice for every sale billed to "Cash sale". The owner gave no reason beyond the choice.
5. The demo runs on stack A on this Mac with the seed (AC-0035, AC-0036). Chosen over the hosted app now, which needs approval under hard rule 7.
6. "Bill to" shows the customer's name only; customer notes are internal and never shown (AC-0020, AC-0040). Chosen over name and notes.
7. An address with no invoice shows a plain message with a link back to Sales, inside the app shell (AC-0025). Chosen over the framework's not-found page, which shows outside the app's look.
8. With no business details set, the page shows a notice and no invoice or print button (AC-0026). Chosen over an invoice with no seller, so that an invoice never goes out without one.
9. A stored price per lb with more than 2 decimal places shows rounded to the cent, as Sales shows it, while the total stays exact (AC-0038). Chosen over showing every stored place.

**Design choices.**

- An invoice is a read of one sale, not a saved record (AC-0010, AC-0011, AC-0012, AC-0013, AC-0015, AC-0016). It rests on the demo sending no real invoice, so nothing has to stay fixed once printed. Saved invoices now would cost two tables, a write function, and a void rule before the demo. The cost: renaming a customer or changing their terms changes what an older sale's invoice shows. The saved-invoices follow-on removes that before real use.
- The page checks the sale before the business details (AC-0025, AC-0026), so an address with no invoice says so even when no details are set.
- The print rules apply only on a page that holds an invoice (AC-0028, AC-0042, AC-0043). Means: `implementation-discovered`. Discovery predicate: a rule in `src/app/globals.css`, scoped to a page that holds the invoice, hides the shell's side menu, top bar, and title-and-banner block. Kill condition: if the scope cannot hold without a change to `src/app/page-header.tsx`, or a rule in `src/app/globals.css`, that another page shows on screen or in print, stop and ask (spec Ask first). Discovered: the invoice wrapper carries a `data-invoice` attribute, and one `@media print` rule in `src/app/globals.css`, outside every cascade layer so it wins over the shell's display utilities, hides the side menu, the top bar, and `<main>`'s first child on a body that `:has()` that attribute. The print button hides itself with Tailwind's `print` variant. `page-header.tsx` is unchanged.

### Data & schema

Owned by: T1

Traces to AC-0001, AC-0002, AC-0003, AC-0004, AC-0010, AC-0011, AC-0012, AC-0013, AC-0015, AC-0016, AC-0037, AC-0044, AC-0045.

- `customers.payment_terms_days`: `integer not null default 0`, with a check that holds AC-0002's range. A probe on stack A showed the Data API's JSON path refuses 30.5 for an `integer` column ("invalid input syntax for type integer"), while a SQL literal 30.5 rounds to 31. That is why AC-0002 is stated for the Data API.
- `business_details`: a one-record table. A boolean primary key that defaults to true, with a check that it is true, makes a second record a key conflict. Its columns are `business_name`, `address`, and `phone`, each `text not null` with a check that it holds a character that is not white space (the regular-expression class `\S`). The address may hold line breaks. The table has no timestamp column, since nothing would keep one current on a direct update.
- Its access follows `20261007182816_access_lockdown.sql` for master data: row level security on; revoke all from `public`, `anon`, `authenticated`, and `service_role`; grant select, insert, and update to `authenticated` and `service_role`; select, insert, and update policies for `authenticated` that call `private.is_operator()`; no delete grant and no delete policy. On stack A the `authenticator` role loads `safeupdate`, so the Data API refuses an update with no row filter; every update a non-operator can send therefore meets both the read policy and the update policy.
- `v_sale_invoice`, `security_invoker = true`: `sales` joined to `customers` (inner, so a sale with no customer has no row), `sale_items`, `finished_goods`, and the finished product, grouped by sale, customer, and product. Its columns are `sale_id`, `sale_number`, `sale_date`, `customer`, `product_code`, `product`, `lbs_sold` (the sum), `price_per_lb` (the one price `record_sale` gives every line), `total` (the sum of lbs times price, exact `numeric`), `payment_terms_days`, `due_date` (`sale_date + payment_terms_days`), and `voided_at`. It selects no cost column and no customer notes. It revokes all from `public`, `anon`, `authenticated`, and `service_role`, then grants select to `authenticated` and `service_role`.
- Checked column types: `sale_items.lbs_sold` is `numeric(14,3)` and `price_per_lb` is `numeric(12,4)`, and `record_sale` stores both as given, so the example sales in AC-0015 and AC-0038 are stored exactly.

**Behavior classes the new members reach.** This table is working material: deleting or rebuilding it changes no criterion. It lists each class from `.claude/skills/new-spec/references/shared-substrate-preservation.md`, the readers found, and the criterion that bounds them. The searches: `grep -rn "pg_class\|information_schema\|pg_tables"` over `test`, `src`, and `scripts` found the catalog readers; `grep -rn "customers"` over `src` found the customer readers; `grep -rn "@media print\|print:"` over `src` found no print rule today.

| Behavior class | Readers reached | Bound |
| --- | --- | --- |
| Direct readers and writers | The access suite's role checks over every table and view; the `customers` readers `listCustomers`, `v_sale_summary`, `v_sale_traceability`, and the access suite's `masterRow`, each of which names its columns | AC-0037, AC-0001, AC-0033 |
| Selection and resolution | The access suite sorts tables into master-data and ledger by `MASTER_TABLES` | AC-0037, AC-0034 |
| Default search or presentation | `src/app/globals.css`, which every page loads; the Recent sales search, which reads the unchanged `v_sale_summary` | AC-0042, AC-0033 |
| Ranking and traversal | The access suite's walk over every table and view in the catalog; `tableFingerprints`' walk over every table | AC-0037, AC-0034 |
| Full and alternate construction | `supabase db reset` (migrations, then the seed); the `MASTER_DATA_SQL` reset in `test/db.ts` | AC-0035, AC-0034 |
| Invalidation and update | `tableFingerprints` in `test/db.ts`, which hashes every table for the "a refusal changes nothing" checks | AC-0034 |
| Lifecycle and cleanup | The `MASTER_DATA_SQL` truncate list; no role may delete a `business_details` record | AC-0037, AC-0034 |
| Serialization | `src/lib/database.types.ts` from `npm run gen:types`; the GraphQL schema the access suite checks | `npm run typecheck`, AC-0037 |
| Supported public compatibility | None found: the spec's `Contract:` is none | none needed |

### Interfaces & contracts

Owned by: T3

No published interface. The page reads `v_sale_invoice` and `business_details` through the Data API as the signed-in caller, like every other page. It reads no other table, so customer notes and costs never reach it (AC-0024, AC-0040).

### Component / module decomposition

Owned by: T2, T3, T4, T5

- `src/lib/format.ts`: the terms wording beside the other formatters (T2).
- A read in `src/lib/` that returns one of three results for a sale id: no invoice, no business details, or the invoice with its business details. A refused read throws. It maps the view row the way `saleSummary` in `src/lib/sales.ts` does (T3). Discovered: `src/lib/sale-invoice.ts`, `readSaleInvoice`. It checks the id with `isUuid` from `src/lib/invoices.ts` before any read, reads the view first, and reads `business_details` only for a sale the view returns.
- `src/app/sales/[saleId]/invoice/page.tsx`: a server page inside `PageShell`, titled "Invoice", with Sales as the current menu item. It passes `fullWidth` and sets the invoice's own width, so the overview's "no page keeps the cap" stays true (T4).
- A small client component for the "Print or save as PDF" button, which calls the browser's print (T4).
- `src/app/sales/result-panel.tsx` and `src/app/sales/recent-sales.tsx`: the "Invoice" link (T5). In a Recent sales row it sits in the actions column, before the Void button or the "Voided" tag.

### State & control flow

Owned by: T4

The invoice page settles, in order (AC-0025, AC-0026, AC-0030, AC-0031, AC-0041):

1. No session: redirect to `/sign-in`, as `src/app/sales/page.tsx` does.
2. Not an operator: the not-allowed page.
3. An id that is not a UUID: the no-invoice message, with no read, since a malformed UUID would make the Data API fail.
4. No `v_sale_invoice` row: the no-invoice message.
5. No `business_details` record: the business-details notice, with no print button.
6. Otherwise: the invoice, with the "Void" mark above it when `voided_at` is set.

A refused or failed read throws, and `src/app/sales/error.tsx`, the nearest error boundary, shows the error view headed "Sales".

### Behavior & rules

Owned by: T4

- The amount on the line equals the total, since a sale holds one product at one price. Both show `total` rounded to the cent; the price per lb shows rounded to the cent (owner decision 9).

### Failure, edge cases & resilience

Owned by: T1, T4

- A sale voided after the invoice was printed shows "Void" the next time its invoice opens (AC-0023).
- A customer renamed, or given new terms, after a sale changes that sale's invoice. This is the accepted cost of the read-of-one-sale shape (see Design decisions).

### Quality attributes (NFRs)

Owned by: T1, T4, T5, T6

- Accessibility: each invoice-page state passes `checkPageState` and `checkDesktopWalk` (AC-0029). Each "Invoice" link meets the 44 px control height the Recent sales links use. The "Void" mark is a word, not only a color.
- Privacy: the seed, the fixture, and every test use made-up names, addresses, and phone numbers. Phone numbers come from the 555-0100 to 555-0199 range set aside for fiction.

### Dependencies & integration

Owned by: T4

No new library and no outbound call. The browser's own print dialog makes the PDF. See [`## Rollout`](#rollout) for the order the migration and the app ship in.

## Tasks

### T1: The database rules and the invoice view hold, and the access suite passes with `business_details` as master data

**Depends on:** none
**Touches:** `supabase/migrations/*_sale_invoice.sql`, `test/sale-invoice-data.test.ts`, `test/access.test.ts`, `test/db.ts`, `src/lib/database.types.ts`

**Tests:**
- TDD, integration against the local stack, in a new `test/sale-invoice-data.test.ts`, one test per criterion with the criterion in its title: AC-0001, AC-0002, AC-0003, AC-0004, AC-0010, AC-0011, AC-0012, AC-0013, AC-0015, AC-0016, AC-0044, AC-0045. Each example sale is made with `record_sale` as its criterion gives it.
- AC-0044: the test empties `business_details` through the direct database session, then has each role send, through the Data API and without asking for the row back, the same record AC-0004's operator insert succeeds with. It counts the rows through the direct session after each. With the table empty, a record the column checks accept, and no row asked back, neither the one-record key, the column checks, nor the read policy can refuse the insert, so the test goes red if the insert policy lacks its operator check.
- AC-0045: the test sends each role's update with a row filter and no row back, then compares the record through the direct session with its value before.
- Goal-based, AC-0037: `test/access.test.ts` passes with `business_details` in `MASTER_TABLES`, `masterRow`, `MASTER_UPDATE`, and the master round's order. Its master round empties `business_details` through the direct database session before each role's insert, since the fixture holds the one record.
- `test/db.ts`: `MASTER_DATA_SQL` truncates `business_details` and inserts one made-up record, and the fixture customer gets terms of 30 days.

**Approach:**
- The access-suite edits land with the migration, not after it: without them the catalog-wide checks treat `business_details` as a ledger table and red.
- Regenerate `src/lib/database.types.ts` with `npm run gen:types` after the migration applies.
- Write the insert policy without its operator check first, see the AC-0044 test go red, then add the check. That shows the test's request reaches the insert policy.

**Done when:** `npm test` passes, with the new suite green and no edit to existing tests beyond those AC-0034 allows.

### T2: The terms wording holds for every day count

**Depends on:** none
**Touches:** `src/lib/format.ts`, `test/terms-format.test.ts`

**Tests:**
- TDD, unit, in a new `test/terms-format.test.ts`: AC-0022, checked for every whole number from 0 to 365.

**Done when:** `npm test` passes, with the new unit test green.

### T3: The data layer returns an invoice, or says why there is none

**Depends on:** T1
**Touches:** `src/lib/`, `test/sale-invoice-data.test.ts`

**Tests:**
- TDD, integration against the local stack: for a sale with a customer and a business-details record, the read returns the invoice with every field AC-0020 lists. For a sale with no customer, an unknown sale id, and a malformed id, it returns no invoice. With the business-details record removed, it returns no business details for a sale with a customer. With select revoked inside the test on `v_sale_invoice`, and then on `business_details`, it throws each time.

**Done when:** `npm test` passes, with the new tests green, and `npm run typecheck` passes.

### T4: The invoice page shows each state and prints the invoice alone

**Depends on:** T2, T3
**Touches:** `src/app/sales/[saleId]/invoice/`, `src/app/globals.css`, `test/e2e/sale-invoice.spec.ts`, `test/e2e/sale-invoice-page.ts`, `test/global-setup.ts`

**Tests:**
- Manual QA exercised by a new browser suite, `test/e2e/sale-invoice.spec.ts`, one test per criterion with the criterion in its title: AC-0020, AC-0021, AC-0023, AC-0024, AC-0025, AC-0026, AC-0027, AC-0028, AC-0029, AC-0030, AC-0031, AC-0038, AC-0039, AC-0040, AC-0041, AC-0042, AC-0043.
- AC-0027: the test replaces the page's print function before the click and checks it was called once.
- AC-0023, AC-0024, AC-0028, AC-0040, AC-0042, and AC-0043: the test switches the page to print media. AC-0028, AC-0042, and AC-0043 run at 390 px and at 1280 px wide. AC-0028 and AC-0042 open an urgent alert the way `test/e2e/alerts.spec.ts` does.
- AC-0042 compares each page's visible text under screen and print media, and AC-0043 compares the invoice's.
- AC-0024: the test's sale has a cost per lb unlike its price per lb. The test checks that its cost per lb, total cost, margin in dollars, and margin percent, each formatted the way the app formats such a figure, appear nowhere in the page's text in either medium.
- AC-0040: the test gives its own customer notes; the fixture customer keeps none.
- AC-0038: the test makes its sale with `record_sale` directly, since the Sales form refuses a 4-place price.
- AC-0041: the test revokes select on `v_sale_invoice`, and then on `business_details`, the way `revokeDailySalesRead` in `test/e2e/home.spec.ts` revokes its view, and restores each after.

**Done when:** `npm test` passes, with the new browser suite green, and `npm run build` passes.

### T5: Sales offers the "Invoice" link and changes nothing else

**Depends on:** T4
**Touches:** `src/app/sales/result-panel.tsx`, `src/app/sales/recent-sales.tsx`, `test/e2e/sale-invoice.spec.ts`, `test/e2e/sales-page.ts`, `test/e2e/sales.spec.ts`, `test/e2e/look-floor-pages.spec.ts`, `test/e2e/list-search.spec.ts`

**Tests:**
- Manual QA exercised by the browser suite: AC-0017, AC-0018, AC-0019.
- Goal-based: the existing Sales and look suites pass with only the Tab-stop edits AC-0034 allows (AC-0032, AC-0033). `listControls` in `test/e2e/sales-page.ts` learns which sales have a customer.

**Done when:** `npm test` passes.

### T6: A reset stack holds the demo's business details and a customer on terms

**Depends on:** T1
**Touches:** `supabase/seed.sql`

**Tests:**
- Goal-based: after the folder check, reset the folder's stack (`supabase db reset` on stack A, `npm run db:reset:stack-b` on stack B), then a read-only query checks AC-0035 and AC-0036.

**Approach:**
- The seed's existing customer gets 30-day terms, and one made-up business-details record is added.

**Done when:** the query shows both criteria hold.

### T7: The durable docs describe what shipped

**Depends on:** T1, T3, T4, T5
**Touches:** `SYSTEM-SPEC.md`, `docs/architecture/overview.md`

**Tests:**
- Goal-based: §4 and the overview say what the spec's Durable Outputs closeout conditions name, and the diff adds no em dash (U+2014) to either file.

**Done when:** both diffs are in the PR and match the migration.

## Rollout

- **Delivery:** local only. The demo runs on stack A on this Mac with the seed. Nothing reaches the hosted project in this delivery.
- **Reversibility:** a later migration can drop the view, the table, and the column. No existing row changes, and no data migrates.
- **Shared stack A:** while this migration is on stack A, the access suite of any folder whose branch lacks it treats `business_details` as a ledger table and fails, before and after this branch merges, until that branch has the migration. Such a folder rebuilds stack A from its own migrations (`supabase db reset`, after the folder check) before its next test run. That reset removes this migration's column, table, and view, so this folder, or any other whose branch has the migration, rebuilds stack A the same way before its own next run.
- **Infrastructure:** none.
- **Deployment sequencing:** if the owner later approves the hosted step, the migration applies before an app build that reads it, and the real business details are entered by SQL outside git.

## Risks

- The Recent sales row is tight on a 320 px phone and in the table layout, and the look suite pins its columns; the new link may wrap or shift a figure. T5 runs `test/e2e/look-polish-tables.spec.ts` and `test/e2e/look-floor-pages.spec.ts` before it touches the Tab-stop lists.
- AC-0042 opens every page twice in two media, which lengthens the browser suite.
- A Mac that sleeps mid-run fails browser tests through expired saved sessions; keep the lid open during `npm test`.

## Changelog

- 2026-12-06: spec approved by jaketlee07
- 2026-12-06: plan approved by jaketlee07
- 2026-12-06: AC-0034 amended by jaketlee07 in chat during the build: its allowed edits now include the two Recent sales row-control lists in `test/e2e/list-search.spec.ts`'s found-row check, which gain the "Invoice" link for a sale with a customer. T5 touches that file.
- 2026-12-06: AC-0034 amended again by jaketlee07 in chat during the build: `test/global-setup.ts` restores select on `v_sale_invoice` and `business_details` when either is missing, as it does for three older relations, so a run killed while a test has one withdrawn heals on the next run. T4 touches that file.
