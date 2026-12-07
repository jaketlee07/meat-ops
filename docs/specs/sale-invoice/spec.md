# Spec: sale-invoice

- **Status:** Shipped <!-- Draft | Approved | Implementing | Shipped | Archived -->
- **Owner:** jaketlee07
- **Plan:** [`plan.md`](plan.md)
- **Constrained by:** the Outcome Guardrail, Boundary, Product-to-experience handoff, and `sale-invoice` delivery contract in the intent [`docs/product/intents/customer-invoices.md`](../../product/intents/customer-invoices.md); the hard rules in [`AGENTS.md`](../../../AGENTS.md); [`SYSTEM-SPEC.md`](../../../SYSTEM-SPEC.md) §11; the Access model and Write path in [`docs/architecture/overview.md`](../../architecture/overview.md)
- **Brief:** none
- **Discovery:** intent:customer-invoices
- **Depends on:** none
- **Contract:** none (one table and one view that only this app reads; no published interface)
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

For any sale with a customer, the business owner opens a printable invoice from Sales that bills the customer for that sale on the customer's payment terms, with its due date, and prints it or saves it as a PDF through the browser. Success is a demo on made-up data where every figure on the invoice matches its sale to the cent and nothing on it shows the business's cost or margin.

## What Changes

- Payment terms, in whole days, on each customer: the `customers` table, through a new migration in `supabase/migrations/`.
- A one-record table of the business's own name, address, and phone, kept as master data: `business_details`, in the same migration.
- One invoice row per sale that has a customer: the view `v_sale_invoice`, in the same migration.
- A read of one sale's invoice: a new module in `src/lib/`.
- The terms wording ("Due on receipt", "Net 30"): `src/lib/format.ts`.
- An invoice page for each sale: `/sales/<sale id>/invoice`, under `src/app/sales/`.
- An "Invoice" link on the saved-sale result and on each Recent sales row whose sale has a customer: `src/app/sales/`.
- Print rules that print the invoice and nothing else, on the invoice page only: `src/app/globals.css` and the invoice page.
- Made-up business details and customer terms for the demo and the tests: `supabase/seed.sql` and the fixture in `test/db.ts`.

## Durable Outputs

| Semantic role | Applicability | Destination | Owner | Expected evidence | Closeout condition |
| --- | --- | --- | --- | --- | --- |
| Current product truth | The schema gains a column, a table, and a view. | `SYSTEM-SPEC.md` §4, under "Reference and catalog", "Sales", and "Derived reads (views)" | Implementer of this spec | The §4 diff in the implementing PR | §4 names `customers.payment_terms_days`, `business_details` and its fields, and `v_sale_invoice` and its columns, as built. |
| Current architecture | The master-data group, the view list, the data layer, the app's routes, and the suites change. | `docs/architecture/overview.md`: the Access model, and the Areas rows for `supabase/migrations/`, `src/lib/`, `src/app/`, `test/`, and `test/e2e/` | Implementer of this spec | The overview diff in the implementing PR | The Access model lists `business_details` with the master-data tables and `v_sale_invoice` with the views, and the view count it states equals the number of views it lists. The `supabase/migrations/` row names the column, the table, and the view. The `src/lib/` row names the invoice read's module and the terms wording. The `src/app/` row names the `/sales/<sale id>/invoice` route, the count of pages it says share the shell equals the pages it lists, and its list of pages that pass `fullWidth` matches the code. The `test/` and `test/e2e/` rows name the new suites. |
| Decision rationale | The owner settled the delivery contract's questions, and the product and access choices around them, on 2026-12-06. The saved-invoices follow-on is shaped from the same intent and needs them. | `### Decomposition decisions` in `docs/product/intents/customer-invoices.md` | jaketlee07, through `close-work` | The intent diff in the close-out PR | Each owner decision in the plan's `### Design decisions` is recorded under the intent's `### Decomposition decisions`, with the option it beat and its reason where the plan records one, and matches what shipped. Each line of the intent that still calls a recorded decision's matter open (under `## Unresolved questions`, in the handoff, or in `Delivery questions`) points to that decision, or is narrowed to what stays open for saved invoices. |

Not applicable:

- Interface compatibility: there is no published interface.
- Operations: the migration does not reach the hosted project in this delivery (`AGENTS.md` hard rule 7).
- Maintainer procedure: no new command.
- User documentation: the repository has no user-documentation surface.
- Release history: `docs/product/changelog.md` holds no released entries.
- Reusable learning: none expected.

Retention: this spec and plan stay in `docs/specs/sale-invoice/`. Their readers are the owner, each implementing session, and each reviewer. After close-out, `close-work` owns the evidence.

## Agent Rules

### Always do

- Give `business_details` and `v_sale_invoice` the access the Access model in `docs/architecture/overview.md` sets for a master-data table and a view, before either ships.

### Ask first

- Adding any write from the app to `customers` or `business_details`.
- Changing the app shell in `src/app/page-header.tsx`, or a rule in `src/app/globals.css`, in a way any other page shows, on screen or in print.

### Never do

- None of this spec's own.

## Testing Strategy

- **TDD, exercised by an integration suite against the local stack (AC-0001, AC-0002, AC-0003, AC-0004, AC-0010, AC-0011, AC-0012, AC-0013, AC-0015, AC-0016, AC-0044, AC-0045):** the terms rule, the one-record rule, the write refusals, and the view's rows, columns, arithmetic, and access settings are each a compressible rule that a query decides.
- **Goal-based, by the catalog-wide checks of the existing access suite (AC-0037):** the suite finds every table and view through the database catalog, so its passing with the new table among the master-data tables shows both new members pass each check it makes of every master-data table and view.
- **TDD, as a unit test of the terms wording (AC-0022):** the wording is a pure function with a closed rule.
- **Manual QA, exercised by an end-to-end browser suite (AC-0017, AC-0018, AC-0019, AC-0020, AC-0021, AC-0023, AC-0024, AC-0025, AC-0026, AC-0027, AC-0028, AC-0029, AC-0030, AC-0031, AC-0038, AC-0039, AC-0040, AC-0041, AC-0042, AC-0043):** each is a state, a trigger, and what the owner sees on screen or in print, which only shows in the rendered page.
- **Goal-based, by running the existing suites with only the edits AC-0034 allows (AC-0032, AC-0033, AC-0034):** a change to the form, a row, or the result panel beyond the new link reds an existing test.
- **Goal-based, by resetting the folder's stack and running a read-only query (AC-0035, AC-0036):** the seed is a script, so loading it and reading what it made settles it.
- **Goal-based, by `npm run typecheck` and `npm run build`:** regenerated database types and the new page compile or they do not.

## Acceptance Criteria

### Payment terms and business details

- [x] **AC-0001.** A customer saved without payment terms has payment terms of 0 days.
- [x] **AC-0002.** Through the Data API, the database accepts customer payment terms of whole days from 0 to 365 and refuses any other value: an operator's update to 0, 30, or 365 succeeds, and one to -1, 366, 30.5, or null is refused.
- [x] **AC-0003.** The database refuses a `business_details` record whose business name, address, or phone is null or holds only white space (spaces, tabs, and line breaks).
- [x] **AC-0004.** While no `business_details` record exists, an operator's insert through the Data API of a record AC-0003 accepts succeeds; while one exists, the database refuses a second.
- [x] **AC-0044.** While no `business_details` record exists, an insert of one through the Data API by anon or by a signed-in non-operator leaves the table empty.
- [x] **AC-0045.** While a `business_details` record exists, an update of it through the Data API by anon or by a signed-in non-operator leaves it as it was.
- [x] **AC-0037.** In the access suite (`test/access.test.ts`), `business_details` passes every check the suite makes of a master-data table, and `v_sale_invoice` passes every check it makes of a view.

### The invoice read

- [x] **AC-0010.** The sales with a row in `v_sale_invoice` are exactly the sales that have a customer, voided or not, one row each.
- [x] **AC-0011.** A `v_sale_invoice` row holds exactly these columns: the sale id, sale number, sale date, customer name, product code, product name, total lbs sold, price per lb, total, payment terms in days, due date, and void time.
- [x] **AC-0012.** `v_sale_invoice` runs as the caller (`security_invoker` is on).
- [x] **AC-0013.** The privileges any role other than its owner holds on `v_sale_invoice` are exactly select for `authenticated` and select for `service_role`.
- [x] **AC-0015.** A row's total is its lbs sold times its price per lb, unrounded. A sale of 500.125 lbs at $2.69 per lb has a total of 1345.33625.
- [x] **AC-0016.** A row's due date is its sale date plus its customer's payment terms in days. A sale on 2026-12-06 to a customer on 30 days is due 2027-01-05.

### The invoice page

- [x] **AC-0017.** On `/sales`, the saved-sale result of a sale with a customer offers a link named "Invoice" that opens that sale's invoice page.
- [x] **AC-0018.** In Recent sales, each row whose sale has a customer offers a link named "Invoice" that opens that sale's invoice page.
- [x] **AC-0019.** A sale with no customer offers no "Invoice" link, in its saved-sale result or in its Recent sales row.
- [x] **AC-0020.** While a `business_details` record exists, the invoice page of a sale with a customer, voided or not, shows on screen an invoice holding each of these: the business's name, its address with its line breaks as written, and its phone; "Bill to" with the customer's name; the invoice number, which is the sale number; the invoice date, which is the sale date; the terms, worded as AC-0022 says; the due date; one line with the product code and name, the lbs, the price per lb, and the amount; and the total.
- [x] **AC-0021.** The invoice of a sale of 500.125 lbs at $2.69 per lb, made on 2026-12-06 to a customer on 30 days, reads "Dec 6, 2026" as its invoice date, "Net 30" as its terms, "Jan 5, 2027" as its due date, "500.125 lbs" as its lbs, "$2.69/lb" as its price per lb, and "$1,345.34" as its amount and as its total.
- [x] **AC-0038.** The invoice of a sale of 500.125 lbs stored at 2.6875 per lb reads "$2.69/lb" as its price per lb and "$1,344.09" as its amount and as its total.
- [x] **AC-0039.** The invoice of a sale to a customer on 0 days reads "Due on receipt" as its terms and its sale date as its due date.
- [x] **AC-0022.** Terms of 0 days are worded "Due on receipt", and terms of N days, for each N from 1 to 365, are worded "Net N".
- [x] **AC-0023.** While the invoice page shows an invoice of a voided sale, the word "Void" shows above the invoice, on screen and in print.
- [x] **AC-0024.** While the invoice page shows an invoice, none of these shows on screen or in print: a cost per lb, a total cost, a margin in dollars, or a margin as a percent.
- [x] **AC-0040.** While the invoice page shows an invoice of a sale whose customer has notes, none of the notes' text shows, on screen or in print.
- [x] **AC-0025.** Whether or not a `business_details` record exists, the invoice address of a sale with no customer, of a sale id that matches no sale, or of an id that is not a valid sale id shows the app shell, and its main content below the page title and banner holds only the message "There's no invoice for this sale." and a link named "Sales" to `/sales`.
- [x] **AC-0026.** While no `business_details` record exists, the invoice page of a sale with a customer shows the app shell, and its main content below the page title and banner holds only the message "Business details aren't set, so this invoice can't be printed yet."
- [x] **AC-0041.** When the database refuses the invoice page's read of the sale, or, for a sale with a customer, its read of the business details, the page shows the error view headed "Sales", with its "Try again" button, in place of any invoice or message.
- [x] **AC-0027.** While the invoice page shows an invoice, it has a button named "Print or save as PDF" that opens the browser's print dialog.
- [x] **AC-0028.** While the invoice page shows an invoice and an urgent alert is open, at a width under 1024 px and at a width of 1024 px or more, the page in print shows none of these: the side menu, the phone top bar, the page title, the urgent banner, and the "Print or save as PDF" button.
- [x] **AC-0043.** While the invoice page shows an invoice, at a width under 1024 px and at a width of 1024 px or more, the invoice's text in print is the same as its text on screen.
- [x] **AC-0042.** While an urgent alert is open, on each page the side menu links to, and on `/sign-in`, at a width under 1024 px and at a width of 1024 px or more, the text the page shows in print is the same as the text it shows on screen.
- [x] **AC-0029.** Each of these invoice-page states passes the browser suite's `checkPageState` and `checkDesktopWalk` with no failed check: an invoice, an invoice of a voided sale, the AC-0025 message, the AC-0026 message, and the AC-0041 error view.
- [x] **AC-0030.** A signed-in non-operator who opens an invoice address sees the not-allowed page and no invoice.
- [x] **AC-0031.** A visitor who is not signed in and opens an invoice address lands on the sign-in page.

### Guardrail, preservation, and demo

- [x] **AC-0032.** On `/sales`, the form's controls, their labels, and their Tab order, from Product code to Save sale, are the same as before this delivery.
- [x] **AC-0033.** Each Recent sales row and the saved-sale result show the same facts, tags, buttons, and links as before this delivery, apart from the "Invoice" link.
- [x] **AC-0034.** Every test that exists before this delivery passes. Its only edits are these: `test/access.test.ts` adds `business_details` to its master-data list and master round; `test/db.ts` resets and seeds `business_details` and customer terms; the Sales Tab-stop lists in `test/e2e/sales-page.ts`, `test/e2e/sales.spec.ts`, and `test/e2e/look-floor-pages.spec.ts` gain the "Invoice" link for each sale with a customer; the two Recent sales row-control lists that `test/e2e/list-search.spec.ts` records for its found-row check gain the "Invoice" link for a sale with a customer; and `test/global-setup.ts` restores select on `v_sale_invoice` and `business_details` to `authenticated` when either is missing.
- [x] **AC-0035.** After a reset of the local stack, `business_details` holds exactly one record.
- [x] **AC-0036.** After a reset of the local stack, at least one sale's customer has payment terms above 0.

## Follow-ons

- jaketlee07: `docs/product/intents/customer-invoices.md`, the second item under `## Decomposition`: saved invoices, which keep their own number, terms, and due date and can cover several sales. It is cut after the demo verdict.
- jaketlee07, in that same saved-invoices work: before an invoice goes to a real customer, a printed or saved invoice must show no app title or app address. Chrome's "Headers and footers" print option stamps the page title and URL in the margins, which this delivery's page-text checks cannot see. Prove it with a print preview or a PDF check (implementation security review, round 1, advisory). The same work gives the invoice page a title that names the invoice, since Chrome offers the page title, now "Meat Ops" for every page, as the saved PDF's file name (implementation frontend review, round 1, advisory). The same work also checks two things from the delegated print check: the printed card fills the page width rather than keeping its screen width, and the page's gray background stays out of the printout when Chrome's "Background graphics" is on.

## Assumptions

- Defaulted: Product: the de-risk verdict is still open (`docs/product/intents/customer-invoices.md`, `## De-risk`). Default: build the demo first, the owner's choice recorded there; if the kill line trips at the demo, this delivery is reframed or dropped (settled by: jaketlee07).
- Technical: the experience-design pack is not installed, so the invoice page's look has no grounded design reference. The screen rules in `docs/architecture/overview.md` and the checks in AC-0029 are its only design bar.

## Retired identifiers

- AC-0005
- AC-0006
- AC-0007
- AC-0008
- AC-0009
- AC-0014
